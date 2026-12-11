import secrets
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select

from ..deps import RedisDep, SessionDep
from ..errors import RateLimited
from ..middleware.mailer import generate_email_code, send_password_reset
from ..models import User, UserStatus
from ..schemas import PasswordForgotIn, PasswordResetIn
from ..security import REFRESH_TTL, password_changed_key, password_hash
from ..middleware.services import invalid_field

router = APIRouter(prefix="/auth/password", tags=["auth"])

RESET_TTL = timedelta(minutes=30)
FORGOT_COOLDOWN = timedelta(seconds=60)
MAX_RESET_ATTEMPTS = 5


async def find_user(session: SessionDep, identifier: str) -> User | None:
    column = User.email if "@" in identifier else User.phone
    return await session.scalar(select(User).where(column == identifier))

@router.post("/forgot", status_code=204)
async def forgot_password(
    data: PasswordForgotIn, background: BackgroundTasks, session: SessionDep, redis: RedisDep
) -> None:
    cooldown_key = f"pwreset_cooldown:{data.identifier}"
    if not await redis.set(cooldown_key, "1", ex=FORGOT_COOLDOWN, nx=True):
        raise RateLimited(max(await redis.ttl(cooldown_key), 1))
    user = await find_user(session, data.identifier)
    if user is None or user.status != UserStatus.active or not user.email:
        return
    code = generate_email_code()
    await redis.set(f"pwreset:{user.id}", code, ex=RESET_TTL)
    await redis.delete(f"pwreset_attempts:{user.id}")
    background.add_task(send_password_reset, user.email, code)

@router.post("/reset", status_code=204)
async def reset_password(data: PasswordResetIn, session: SessionDep, redis: RedisDep) -> None:
    user = await find_user(session, data.identifier)
    if user is None or user.status != UserStatus.active:
        raise invalid_field("code", "Invalid or expired code")
    code_key, attempts_key = f"pwreset:{user.id}", f"pwreset_attempts:{user.id}"
    attempts = await redis.incr(attempts_key)
    if attempts == 1:
        await redis.expire(attempts_key, RESET_TTL)
    code = await redis.get(code_key)
    if attempts > MAX_RESET_ATTEMPTS or code is None or not secrets.compare_digest(code, data.code):
        raise invalid_field("code", "Invalid or expired code")
    user.password_hash = await run_in_threadpool(password_hash.hash, data.new_password)
    await redis.set(password_changed_key(user.id), int(datetime.now(UTC).timestamp()),
        ex=REFRESH_TTL)
    await session.commit()
    await redis.delete(code_key, attempts_key)
