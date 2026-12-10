import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select

from ..config import settings
from ..deps import RedisDep, SessionDep
from ..errors import RateLimited
from ..mailer import send_password_reset
from ..models import User, UserStatus
from ..schemas import PasswordForgotIn, PasswordResetIn
from ..security import REFRESH_TTL, password_changed_key, password_hash
from ..services import invalid_field

router = APIRouter(prefix="/auth/password", tags=["auth"])

RESET_TTL = timedelta(minutes=30)
FORGOT_COOLDOWN = timedelta(seconds=60)


@router.post("/forgot", status_code=204)
async def forgot_password(
    data: PasswordForgotIn, background: BackgroundTasks, session: SessionDep, redis: RedisDep
) -> None:
    cooldown_key = f"pwreset_cooldown:{data.identifier}"
    if not await redis.set(cooldown_key, "1", ex=FORGOT_COOLDOWN, nx=True):
        raise RateLimited(max(await redis.ttl(cooldown_key), 1))
    column = User.email if "@" in data.identifier else User.phone
    user = await session.scalar(select(User).where(column == data.identifier))
    if user is None or user.status != UserStatus.active or not user.email:
        return
    token = secrets.token_urlsafe(32)
    previous = await redis.set(f"pwreset_user:{user.id}", token, ex=RESET_TTL, get=True)
    if previous:
        await redis.delete(f"pwreset:{previous}")
    await redis.set(f"pwreset:{token}", str(user.id), ex=RESET_TTL)
    url = f"{settings.frontend_url.rstrip('/')}/password/reset#token={token}"
    background.add_task(send_password_reset, user.email, url)

@router.post("/reset", status_code=204)
async def reset_password(data: PasswordResetIn, session: SessionDep, redis: RedisDep) -> None:
    user_id = await redis.getdel(f"pwreset:{data.token}")
    user = await session.get(User, uuid.UUID(user_id)) if user_id else None
    if user is None or user.status != UserStatus.active:
        raise invalid_field("token", "Invalid or expired token")
    user.password_hash = await run_in_threadpool(password_hash.hash, data.password)
    await redis.set(password_changed_key(user.id), int(datetime.now(UTC).timestamp()),
        ex=REFRESH_TTL)
    await session.commit()
