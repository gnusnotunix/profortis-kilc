import asyncio
import logging
import subprocess
import tempfile
import uuid
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import and_, or_, select, update

from ..db import AsyncSessionLocal, engine
from ..models import Lesson, Recording, RecordingStatus
from ..middleware.rules import JOIN_WINDOW
from ..middleware.storage import BUCKET, CONTENT_TYPE, recording_key, s3, slice_prefix
from .worker import celery_app

logger = logging.getLogger(__name__)

STUCK = timedelta(hours=1)
FFMPEG_TIMEOUT = 600


def list_slices(recording_id: str) -> list[str]:
    pages = s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET,
        Prefix=slice_prefix(recording_id))
    return [item["Key"] for page in pages for item in page.get("Contents", [])]

def merge(recording_id: str, keys: list[str]) -> tuple[RecordingStatus, int]:
    parts: dict[int, dict[int, str]] = defaultdict(dict)
    for key in keys:
        part, index = Path(key).stem.split("-")
        parts[int(part)][int(index)] = key
    complete = all(sorted(slices) == list(range(len(slices))) for slices in parts.values())
    with tempfile.TemporaryDirectory() as tmp:
        files = []
        for part in sorted(parts):
            if 0 not in parts[part]:
                continue
            path = Path(tmp) / f"{part}.webm"
            with path.open("wb") as out:
                for index in sorted(parts[part]):
                    out.write(s3.get_object(Bucket=BUCKET, Key=parts[part][index])["Body"].read())
            files.append(path)
        if not files:
            raise ValueError("no playable slices")
        listing = Path(tmp) / "parts.txt"
        listing.write_text("".join(f"file '{path}'\n" for path in files))
        output = Path(tmp) / "recording.webm"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
            "-c", "copy", str(output)], check=True, timeout=FFMPEG_TIMEOUT)
        duration = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "csv=p=0", str(output)], check=True, capture_output=True, text=True,
            timeout=FFMPEG_TIMEOUT).stdout
        s3.upload_file(str(output), BUCKET, recording_key(recording_id),
            ExtraArgs={"ContentType": CONTENT_TYPE})
    status = RecordingStatus.ready if complete and len(files) == len(parts) else RecordingStatus.partial
    return status, round(float(duration))

async def set_result(recording_id: str, status: RecordingStatus, duration: int | None) -> None:
    async with AsyncSessionLocal() as session:
        await session.execute(update(Recording).where(Recording.id == uuid.UUID(recording_id),
            Recording.status == RecordingStatus.finalizing)
            .values(status=status, duration_s=duration))
        await session.commit()

async def finalize(recording_id: str) -> None:
    try:
        async with AsyncSessionLocal() as session:
            status = await session.scalar(select(Recording.status)
                .where(Recording.id == uuid.UUID(recording_id)))
        if status != RecordingStatus.finalizing:
            return
        keys = list_slices(recording_id)
        try:
            result, duration = merge(recording_id, keys)
        except Exception:
            logger.exception("recording merge failed recording=%s", recording_id)
            await set_result(recording_id, RecordingStatus.failed, None)
            return
        await set_result(recording_id, result, duration)
        for start in range(0, len(keys), 1000):
            s3.delete_objects(Bucket=BUCKET, Delete={
                "Objects": [{"Key": key} for key in keys[start:start + 1000]], "Quiet": True})
    finally:
        await engine.dispose()

async def sweep() -> list[str]:
    now = datetime.now(UTC)
    try:
        async with AsyncSessionLocal() as session:
            ids = (await session.scalars(select(Recording.id)
                .join(Lesson, Lesson.id == Recording.lesson_id)
                .where(or_(
                    and_(Recording.status == RecordingStatus.recording,
                        Lesson.end_at < now - JOIN_WINDOW),
                    and_(Recording.status == RecordingStatus.finalizing,
                        Recording.updated_at < now - STUCK),
                )))).all()
            if ids:
                await session.execute(update(Recording).where(Recording.id.in_(ids))
                    .values(status=RecordingStatus.finalizing))
                await session.commit()
        return [str(recording_id) for recording_id in ids]
    finally:
        await engine.dispose()


@celery_app.task(name="recordings.finalize")
def finalize_task(recording_id: str) -> None:
    asyncio.run(finalize(recording_id))

@celery_app.task(name="recordings.sweep")
def sweep_task() -> None:
    for recording_id in asyncio.run(sweep()):
        finalize_task.delay(recording_id)
