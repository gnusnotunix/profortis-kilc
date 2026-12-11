import json
import secrets
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter

from ..config import settings
from ..deps import CurrentUser, RedisDep, SessionDep
from ..errors import OutsideJoinWindow
from ..models import Role, StudentProfile, VideoMode
from ..middleware.rules import TICKET_TTL
from ..schemas import PlatformJoinOut, ZoomJoinOut, age
from ..middleware.services import can_join, get_participant_lesson
from .signaling.signal import ticket_key
from .signaling.turn_credentials import turn_servers

router = APIRouter(prefix="/lessons", tags=["lessons"])


@router.post("/{lesson_id}/join", response_model=PlatformJoinOut | ZoomJoinOut, status_code=200)
async def join_lesson(
    lesson_id: uuid.UUID, user: CurrentUser, session: SessionDep, redis: RedisDep
):
    lesson = await get_participant_lesson(session, lesson_id, user)
    if not can_join(lesson, datetime.now(UTC)):
        raise OutsideJoinWindow()
    if lesson.video_mode == VideoMode.zoom and lesson.zoom_join_url:
        return ZoomJoinOut(join_url=lesson.zoom_join_url)

    profile = await session.get_one(StudentProfile, lesson.student_id)
    relay = age(profile.date_of_birth) < 18
    # turn, expires_at = await turn_servers(redis)
    turn = turn_servers()
    role = Role.student if user.id == lesson.student_id else Role.expert
    ticket = secrets.token_urlsafe(32)
    await redis.set(ticket_key(ticket), json.dumps({
        "user_id": str(user.id), "lesson_id": str(lesson.id), "role": role, "relay": relay,
    }), ex=TICKET_TTL)
    return PlatformJoinOut(
        signaling_url=settings.signaling_url,
        ticket=ticket,
        expires_in=TICKET_TTL,
        role=role,
        ice_transport_policy="relay" if relay else "all",
        ice_servers=[{"urls": settings.stun_urls}, *turn],
        # credentials_expire_at=expires_at,
        credentials_expire_at=None,
        zoom_join_url=lesson.zoom_join_url,
    )
