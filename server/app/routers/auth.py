import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Response
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis

from ..config import settings
from ..deps import CurrentUser, RedisDep, SessionDep, check_status, load_active_user
from ..errors import ConsentRequired, RateLimited, Unauthorized
from ..middleware.mailer import generate_email_code, send_verification_code
from ..models import (Consent, ConsentType, ExpertProfession, ExpertProfile, ExpertStatus,
    GrantedBy, Profession, Role, StudentProfile, User, UserStatus)
from ..schemas import (ExpertRegisterIn, LoginIn, MeOut, StudentRegisterIn, TokenOut, UserOut,
    VerifyIn, VerifyResendIn, age)
from ..middleware.services import invalid_field
from ..security import (ACCESS_TTL, DUMMY_HASH, REFRESH_COOKIE, REFRESH_TTL, create_token,
    password_changed_key, password_hash, refresh_bearer)

router = APIRouter(tags=["auth"])

COOKIE_OPTIONS = {"path": "/api/v1/auth", "httponly": True, "secure": True, "samesite": "strict"}

RefreshPayload = Annotated[dict, Depends(refresh_bearer)]

CODE_TTL = timedelta(minutes=15)
MAX_CODE_ATTEMPTS = 5
RESEND_COOLDOWN = timedelta(seconds=60)


async def get_profile(user: User, session: AsyncSession) -> StudentProfile | ExpertProfile:
    model = StudentProfile if user.role == Role.student else ExpertProfile
    return await session.get_one(model, user.id)

async def issue_tokens(
    user: User, response: Response, session: AsyncSession, redis: Redis
) -> TokenOut:
    profile = await get_profile(user, session)
    jti = uuid.uuid4().hex
    await redis.set(f"refresh:{jti}", str(user.id), ex=REFRESH_TTL)
    response.set_cookie(
        REFRESH_COOKIE,
        create_token(user.id, "refresh", jti),
        max_age=int(REFRESH_TTL.total_seconds()),
        **COOKIE_OPTIONS,
    )
    return TokenOut(
        access_token=create_token(user.id, "access"),
        expires_in=int(ACCESS_TTL.total_seconds()),
        user=UserOut(id=user.id, role=user.role, status=user.status,
            display_name=profile.display_name),
    )


async def send_code(email: str, redis: Redis, background: BackgroundTasks) -> None:
    code = generate_email_code()
    await redis.set(f"verify_code:{email}", code, ex=CODE_TTL)
    await redis.delete(f"verify_attempts:{email}")
    background.add_task(send_verification_code, email, code)


async def ensure_contacts_free(session: AsyncSession, email: str | None, phone: str | None) -> None:
    for field, column, value in (("email", User.email, email), ("phone", User.phone, phone)):
        if value and await session.scalar(select(User.id).where(column == value)):
            raise invalid_field(field, "Already registered")


@router.post("/auth/register/student", response_model=UserOut, status_code=201)
async def register_student(
    data: StudentRegisterIn, background: BackgroundTasks, session: SessionDep, redis: RedisDep
):
    is_minor = age(data.date_of_birth) < 18
    granted = {c.type for c in data.consents
        if not is_minor or c.granted_by == GrantedBy.guardian}
    missing = {ConsentType.terms, ConsentType.privacy} - granted
    if missing:
        raise ConsentRequired(details={"missing": sorted(missing)})

    await ensure_contacts_free(session, data.email, data.phone)

    user = User(
        role=Role.student,
        email=data.email,
        phone=data.phone,
        password_hash=await run_in_threadpool(password_hash.hash, data.password),
        status=UserStatus.pending if data.email else UserStatus.active,
        timezone=data.timezone,
        locale=data.locale,
    )
    try:
        session.add(user)
        await session.flush()
        guardian = data.guardian if is_minor else None
        session.add(StudentProfile(
            user_id=user.id,
            full_name=data.full_name,
            display_name=data.display_name,
            date_of_birth=data.date_of_birth,
            education_stage=data.education_stage,
            grade_or_year=data.grade_or_year,
            guardian_name=guardian.name if guardian else None,
            guardian_phone=guardian.phone if guardian else None,
            guardian_email=guardian.email if guardian else None,
        ))
        now = datetime.now(UTC)
        session.add_all(Consent(user_id=user.id, type=c.type, granted_by=c.granted_by,
            text_version=c.text_version, granted_at=now) for c in data.consents)
        await session.commit()
    except IntegrityError:
        raise invalid_field("email" if data.email else "phone", "Already registered")

    if data.email:
        await send_code(data.email, redis, background)
    return UserOut(id=user.id, role=user.role, status=user.status,
        display_name=data.display_name)

@router.post("/auth/register/expert", response_model=UserOut, status_code=201)
async def register_expert(
    data: ExpertRegisterIn, background: BackgroundTasks, session: SessionDep, redis: RedisDep
):
    missing = {ConsentType.terms, ConsentType.privacy} - {c.type for c in data.consents}
    if missing:
        raise ConsentRequired(details={"missing": sorted(missing)})

    await ensure_contacts_free(session, data.email, data.phone)
    profession_ids = set(data.profession_ids)
    known = set(await session.scalars(select(Profession.id)
        .where(Profession.id.in_(profession_ids), Profession.is_active)))
    if known != profession_ids:
        raise invalid_field("profession_ids", "Unknown profession")

    user = User(
        role=Role.expert,
        email=data.email,
        phone=data.phone,
        password_hash=await run_in_threadpool(password_hash.hash, data.password),
        status=UserStatus.pending if data.email else UserStatus.active,
        timezone=data.timezone,
        locale=data.locale,
    )
    try:
        session.add(user)
        await session.flush()
        session.add(ExpertProfile(
            user_id=user.id,
            full_name=data.full_name,
            display_name=data.display_name,
            photo_url=data.photo_url,
            headline=data.headline,
            description=data.description,
            education=data.education,
            years_experience=data.years_experience,
            languages=list(data.languages),
            status=ExpertStatus.approved if settings.payments_mode == "mock" else ExpertStatus.pending,
        ))
        session.add_all(ExpertProfession(expert_id=user.id, profession_id=i)
            for i in profession_ids)
        now = datetime.now(UTC)
        session.add_all(Consent(user_id=user.id, type=c.type, granted_by=c.granted_by,
            text_version=c.text_version, granted_at=now) for c in data.consents)
        await session.commit()
    except IntegrityError:
        raise invalid_field("email" if data.email else "phone", "Already registered")

    if data.email:
        await send_code(data.email, redis, background)
    return UserOut(id=user.id, role=user.role, status=user.status,
        display_name=data.display_name)

@router.post("/auth/verify", status_code=204)
async def verify(data: VerifyIn, session: SessionDep, redis: RedisDep) -> None:
    code_key = f"verify_code:{data.email}"
    attempts_key = f"verify_attempts:{data.email}"
    attempts = await redis.incr(attempts_key)
    if attempts == 1:
        await redis.expire(attempts_key, CODE_TTL)
    code = await redis.get(code_key)
    if attempts > MAX_CODE_ATTEMPTS or code is None or not secrets.compare_digest(code, data.code):
        raise invalid_field("code", "Invalid or expired code")
    user = await session.scalar(select(User).where(User.email == data.email))
    if user is None or user.status != UserStatus.pending:
        raise invalid_field("code", "Invalid or expired code")
    user.status = UserStatus.active
    await session.commit()
    await redis.delete(code_key, attempts_key)

@router.post("/auth/verify/resend", status_code=204)
async def resend_code(
    data: VerifyResendIn, background: BackgroundTasks, session: SessionDep, redis: RedisDep
) -> None:
    cooldown_key = f"verify_cooldown:{data.email}"
    if not await redis.set(cooldown_key, "1", ex=RESEND_COOLDOWN, nx=True):
        raise RateLimited(max(await redis.ttl(cooldown_key), 1))
    user = await session.scalar(select(User).where(User.email == data.email))
    if user and user.status == UserStatus.pending:
        await send_code(data.email, redis, background)

@router.post("/auth/login", response_model=TokenOut, status_code=200)
async def login(
    data: LoginIn, response: Response, session: SessionDep, redis: RedisDep
):
    column = User.email if "@" in data.identifier else User.phone
    user = await session.scalar(select(User).where(column == data.identifier))
    hashed = user.password_hash if user else DUMMY_HASH
    valid = await run_in_threadpool(password_hash.verify, data.password, hashed)
    if user is None or not valid:
        raise Unauthorized("Invalid credentials")
    check_status(user)
    return await issue_tokens(user, response, session, redis)

@router.post("/auth/refresh", response_model=TokenOut, status_code=200)
async def refresh(
    payload: RefreshPayload, response: Response, session: SessionDep, redis: RedisDep
):
    if await redis.getdel(f"refresh:{payload['jti']}") is None:
        raise Unauthorized()
    changed_at = await redis.get(password_changed_key(payload["sub"]))
    if changed_at and payload["iat"] <= int(changed_at):
        raise Unauthorized()
    user = await load_active_user(uuid.UUID(payload["sub"]), session)
    return await issue_tokens(user, response, session, redis)

@router.post("/auth/logout", status_code=204)
async def logout(
    user: CurrentUser, payload: RefreshPayload, response: Response, redis: RedisDep
) -> None:
    if payload["sub"] != str(user.id):
        raise Unauthorized()
    await redis.delete(f"refresh:{payload['jti']}")
    response.delete_cookie(REFRESH_COOKIE, **COOKIE_OPTIONS)

@router.get("/me", response_model=MeOut, status_code=200, response_model_exclude_none=True)
async def me(user: CurrentUser, session: SessionDep):
    profile = await get_profile(user, session)
    is_minor = age(profile.date_of_birth) < 18 if isinstance(profile, StudentProfile) else None
    return MeOut(id=user.id, role=user.role, status=user.status,
        display_name=profile.display_name, timezone=user.timezone, locale=user.locale,
        is_minor=is_minor)
