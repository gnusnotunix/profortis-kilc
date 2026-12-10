import uuid
from collections.abc import AsyncIterator
from typing import Annotated
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis
from starlette.requests import HTTPConnection

from .db import AsyncSessionLocal
from .errors import AccountSuspended, Forbidden, Unauthorized, VerificationRequired
from .models import ExpertProfile, ExpertStatus, Role, User, UserStatus
from .security import access_bearer

async def get_db() -> AsyncIterator[AsyncSession]:
    async with AsyncSessionLocal() as session:
        yield session

def get_redis(conn: HTTPConnection) -> Redis:
    return conn.app.state.redis


RedisDep = Annotated[Redis, Depends(get_redis)]
SessionDep = Annotated[AsyncSession, Depends(get_db)]


async def load_active_user(user_id: uuid.UUID, session: AsyncSession) -> User:
    user = await session.get(User, user_id)
    if user is None:
        raise Unauthorized()
    check_status(user)
    return user

def check_status(user: User) -> None:
    if user.status == UserStatus.suspended:
        raise AccountSuspended()
    if user.status == UserStatus.pending:
        raise VerificationRequired()
    if user.status != UserStatus.active:
        raise Unauthorized()

async def get_current_user(
    payload: Annotated[dict, Depends(access_bearer)], session: SessionDep
) -> User:
    return await load_active_user(uuid.UUID(payload["sub"]), session)


CurrentUser = Annotated[User, Depends(get_current_user)]


async def get_current_student(user: CurrentUser) -> User:
    if user.role != Role.student:
        raise Forbidden()
    return user

async def get_current_expert(user: CurrentUser, session: SessionDep) -> User:
    if user.role != Role.expert:
        raise Forbidden()
    profile = await session.get(ExpertProfile, user.id)
    if profile is None or profile.status != ExpertStatus.approved:
        raise Forbidden()
    return user


CurrentStudent = Annotated[User, Depends(get_current_student)]
CurrentExpert = Annotated[User, Depends(get_current_expert)]
