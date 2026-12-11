import asyncio
import contextlib
import json
import logging
import time
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import update

from ...config import settings
from ...db import AsyncSessionLocal
from ...deps import RedisDep
from ...models import Lesson, LessonStatus
from ...middleware.rules import JOIN_WINDOW, LESSON_ENDING
from ...middleware.services import can_join

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_MESSAGE_BYTES = 64 * 1024
RATE_PER_MINUTE = 120
IDLE_SECONDS = 60
RELAYED = {"offer", "answer", "ice", "pc-state", "media-state", "recording-state"}
ALLOWED = RELAYED | {"ready", "stats", "ping", "bye"}


class Close(Exception):
    pass


def ticket_key(ticket: str) -> str:
    return f"sig:ticket:{ticket}"

def iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat().replace("+00:00", "Z")

async def execute(stmt) -> None:
    async with AsyncSessionLocal() as session:
        await session.execute(stmt)
        await session.commit()


@router.websocket("/ws/signaling")
async def signaling(ws: WebSocket, redis: RedisDep, ticket: str = ""):
    await ws.accept()
    origin = (ws.headers.get("origin") or "").rstrip("/")
    if origin not in settings.allowed_origins:
        return await ws.close(4403)
    raw = await redis.getdel(ticket_key(ticket)) if ticket else None
    if raw is None:
        return await ws.close(4401)
    data = json.loads(raw)
    async with AsyncSessionLocal() as session:
        lesson = await session.get(Lesson, uuid.UUID(data["lesson_id"]))
    if lesson is None or not can_join(lesson, datetime.now(UTC)):
        return await ws.close(4410)

    role, relay = data["role"], data["relay"]
    mine = f"sig:{lesson.id}:{role}"
    theirs = f"sig:{lesson.id}:{'expert' if role == 'student' else 'student'}"
    column = (Lesson.student_connected_seconds if role == "student"
        else Lesson.expert_connected_seconds)
    ready = peer_ready = False
    since: float | None = None
    left: str | None = "disconnected"
    lock = asyncio.Lock()
    pubsub = redis.pubsub()

    async def send(message: dict) -> None:
        async with lock:
            await ws.send_json(message)

    async def publish(message: dict) -> None:
        await redis.publish(theirs, json.dumps(message))

    async def flush(stop: bool = False) -> None:
        nonlocal since
        if since is None:
            return
        seconds = int(time.monotonic() - since)
        since = None if stop else since + seconds
        if seconds:
            await execute(update(Lesson).where(Lesson.id == lesson.id)
                .values({column: column + seconds}))

    async def listen() -> None:
        nonlocal ready, peer_ready, left
        async for item in pubsub.listen():
            if item["type"] != "message":
                continue
            message = json.loads(item["data"])
            kind = message["type"]
            if kind == "kick":
                left = None
                raise Close(4409)
            if kind == "ready":
                peer_ready = True
                if ready:
                    await send({"type": "start"})
                continue
            if kind in ("peer-joined", "peer-left"):
                ready = peer_ready = False
            await send(message)
        raise Close(1011)

    async def clock() -> None:
        await asyncio.sleep(max((lesson.end_at - LESSON_ENDING - datetime.now(UTC)).total_seconds(), 0))
        seconds_left = int((lesson.end_at - datetime.now(UTC)).total_seconds())
        if seconds_left > 0:
            await send({"type": "lesson-ending", "seconds_left": seconds_left})
        await asyncio.sleep(max((lesson.end_at + JOIN_WINDOW - datetime.now(UTC)).total_seconds(), 0))
        raise Close(4410)

    async def receive() -> None:
        nonlocal ready, since, left
        window, count = time.monotonic(), 0
        while True:
            async with asyncio.timeout(IDLE_SECONDS):
                text = await ws.receive_text()
            if len(text.encode()) > MAX_MESSAGE_BYTES:
                raise Close(1009)
            if time.monotonic() - window >= 60:
                window, count = time.monotonic(), 0
            count += 1
            if count > RATE_PER_MINUTE:
                raise Close(4429)
            try:
                message = json.loads(text)
                kind = str(message["type"])
            except (ValueError, TypeError, KeyError):
                message, kind = {}, None
            if kind not in ALLOWED:
                await send({"type": "error", "code": "validation_error", "message": "Invalid message"})
            elif kind == "ping":
                await flush()
                await send({"type": "pong"})
            elif kind == "bye":
                left = "bye"
                raise Close(1000)
            elif kind == "ready":
                ready = True
                if peer_ready:
                    await send({"type": "start"})
                await publish({"type": "ready"})
            elif kind == "stats":
                logger.info("webrtc stats lesson=%s role=%s %s", lesson.id, role, text)
            elif kind == "recording-state" and role != "student":
                await send({"type": "error", "code": "forbidden", "message": "Only the student can record"})
            else:
                candidate = message.get("candidate")
                line = candidate.get("candidate") if isinstance(candidate, dict) else candidate
                if kind == "ice" and relay and line and " typ relay" not in str(line):
                    continue
                if kind == "pc-state":
                    if message.get("state") != "connected":
                        await flush(stop=True)
                    elif since is None:
                        since = time.monotonic()
                        await execute(update(Lesson).where(Lesson.id == lesson.id,
                            Lesson.status == LessonStatus.scheduled)
                            .values(status=LessonStatus.in_progress))
                await publish(message)

    tasks: list[asyncio.Task] = []
    code: int | None = 1011
    try:
        await redis.publish(mine, json.dumps({"type": "kick"}))
        await pubsub.subscribe(mine)
        await pubsub.get_message(timeout=5)
        [(_, present)] = await redis.pubsub_numsub(theirs)
        await publish({"type": "peer-joined"})
        await send({"type": "welcome", "role": role, "polite": role == "student",
            "peer_present": present > 0,
            "lesson": {"start_at": iso(lesson.start_at), "end_at": iso(lesson.end_at)},
            "server_time": iso(datetime.now(UTC))})
        tasks = [asyncio.create_task(job) for job in (receive(), listen(), clock())]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        done.pop().result()
    except Close as error:
        code = error.args[0]
    except TimeoutError:
        code = 4408
    except WebSocketDisconnect:
        code = None
    except Exception:
        logger.exception("signaling failed lesson=%s role=%s", lesson.id, role)
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        if code:
            with contextlib.suppress(Exception):
                await ws.close(code)
        await pubsub.aclose()
        if left:
            await publish({"type": "peer-left", "reason": left})
        await flush(stop=True)
