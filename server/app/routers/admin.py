import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, or_, select, update

from ..config import settings
from ..deps import RedisDep, SessionDep
from ..errors import NotFound, RateLimited, Unauthorized
from ..middleware.rules import COMMISSION_BPS
from ..middleware.services import invalid_field, lesson_outs, subscription_outs
from ..models import (
    Consent,
    EducationStage,
    ExpertProfile,
    ExpertStatus,
    Issue,
    Lesson,
    LessonKind,
    LessonSettlement,
    LessonStatus,
    Locale,
    Plan,
    Recording,
    Review,
    Role,
    StudentProfile,
    Subscription,
    SubscriptionStatus,
    User,
    UserStatus,
    VideoMode,
)
from ..schemas import (
    Email,
    GradeOrYear,
    LessonOut,
    Moment,
    Money,
    Phone,
    PlanOut,
    SubscriptionOut,
)
from ..security import password_changed_key, password_hash

router = APIRouter(prefix="/admin", tags=["admin"])

ADMIN_COOKIE = "admin_session"
ADMIN_COOKIE_OPTIONS = {
    "path": "/api/v1/admin",
    "httponly": True,
    "secure": True,
    "samesite": "strict",
}
ADMIN_SESSION_TTL = timedelta(hours=2)
ADMIN_LOGIN_MAX_ATTEMPTS = 5
ADMIN_LOGIN_WINDOW = timedelta(minutes=15)


def ensure_admin_enabled() -> str:
    if settings.admin_user_password is None:
        raise NotFound()
    val = settings.admin_user_password.get_secret_value()
    if len(val) < 32:
        raise NotFound()
    return val


async def require_admin(request: Request, redis: RedisDep) -> None:
    ensure_admin_enabled()
    token = request.cookies.get(ADMIN_COOKIE)
    if not token or not await redis.exists(f"admin_session:{token}"):
        raise Unauthorized()


AdminDep = Annotated[None, Depends(require_admin)]


class AdminLoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)


class AdminSessionOut(BaseModel):
    username: Literal["admin"] = "admin"
    authenticated: bool = True


class AdminOverviewOut(BaseModel):
    total_users: int
    students_count: int
    experts_count: int
    pending_experts_count: int
    active_subscriptions_count: int
    lessons_count: int
    live_lessons_count: int
    plans: list[PlanOut]


class AdminUserOut(BaseModel):
    id: uuid.UUID
    role: Role
    status: UserStatus
    email: str | None
    phone: str | None
    timezone: str
    locale: Locale
    created_at: datetime
    display_name: str
    full_name: str
    education_stage: EducationStage | None = None
    grade_or_year: str | None = None
    expert_status: ExpertStatus | None = None
    headline: str | None = None
    description: str | None = None
    education: str | None = None
    years_experience: int | None = None
    rating_avg: float | None = None
    rating_count: int | None = None


class AdminUserUpdateIn(BaseModel):
    status: UserStatus | None = None
    timezone: str | None = Field(default=None, min_length=1, max_length=64)
    locale: Locale | None = None
    email: Email | None = None
    phone: Phone | None = None
    display_name: str | None = Field(default=None, min_length=1, max_length=100)
    full_name: str | None = Field(default=None, min_length=1, max_length=200)
    education_stage: EducationStage | None = None
    grade_or_year: GradeOrYear | None = None
    expert_status: ExpertStatus | None = None
    headline: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    education: str | None = None
    years_experience: int | None = Field(default=None, ge=0, le=80)
    new_password: str | None = Field(default=None, min_length=8, max_length=128)


class AdminSubscriptionOut(SubscriptionOut):
    student_id: uuid.UUID
    student_display_name: str


class AdminSubscriptionCreateIn(BaseModel):
    student_id: uuid.UUID
    expert_id: uuid.UUID
    plan_id: uuid.UUID
    period_days: int | None = Field(default=None, ge=1, le=3650)
    lessons_total: int | None = Field(default=None, ge=1, le=500)


class AdminLessonOut(LessonOut):
    student_id: uuid.UUID
    subscription_id: uuid.UUID | None


class AdminLessonCreateIn(BaseModel):
    student_id: uuid.UUID
    expert_id: uuid.UUID
    start_now: bool = False
    start_at: Moment | None = None
    duration_minutes: int = Field(default=45, ge=5, le=240)
    kind: LessonKind = LessonKind.regular
    subscription_id: uuid.UUID | None = None
    video_mode: VideoMode = VideoMode.platform
    zoom_join_url: str | None = Field(default=None, max_length=2048)


class AdminLessonUpdateIn(BaseModel):
    status: LessonStatus | None = None
    start_now: bool = False
    start_at: Moment | None = None
    duration_minutes: int | None = Field(default=None, ge=5, le=240)
    video_mode: VideoMode | None = None
    zoom_join_url: str | None = Field(default=None, max_length=2048)


async def _build_admin_user_out(session: SessionDep, user: User) -> AdminUserOut:
    if user.role == Role.student:
        profile = await session.get(StudentProfile, user.id)
        return AdminUserOut(
            id=user.id,
            role=user.role,
            status=user.status,
            email=user.email,
            phone=user.phone,
            timezone=user.timezone,
            locale=user.locale,
            created_at=user.created_at,
            display_name=profile.display_name if profile else "—",
            full_name=profile.full_name if profile else "—",
            education_stage=profile.education_stage if profile else None,
            grade_or_year=profile.grade_or_year if profile else None,
        )
    profile = await session.get(ExpertProfile, user.id)
    return AdminUserOut(
        id=user.id,
        role=user.role,
        status=user.status,
        email=user.email,
        phone=user.phone,
        timezone=user.timezone,
        locale=user.locale,
        created_at=user.created_at,
        display_name=profile.display_name if profile else "—",
        full_name=profile.full_name if profile else "—",
        expert_status=profile.status if profile else None,
        headline=profile.headline if profile else None,
        description=profile.description if profile else None,
        education=profile.education if profile else None,
        years_experience=profile.years_experience if profile else None,
        rating_avg=profile.rating_avg if profile else None,
        rating_count=profile.rating_count if profile else None,
    )


@router.post("/login", response_model=AdminSessionOut, status_code=200)
async def admin_login(
    data: AdminLoginIn, request: Request, response: Response, redis: RedisDep
):
    expected_pw = ensure_admin_enabled()
    ip = request.client.host if request.client else "unknown"
    fail_key = f"admin_login_fail:{ip}"

    fails_raw = await redis.get(fail_key)
    if fails_raw and int(fails_raw) >= ADMIN_LOGIN_MAX_ATTEMPTS:
        raise RateLimited(max(await redis.ttl(fail_key), 1))

    user_ok = secrets.compare_digest(data.username.strip(), "admin")
    pass_ok = secrets.compare_digest(data.password, expected_pw)
    if not (user_ok and pass_ok):
        count = await redis.incr(fail_key)
        if count == 1:
            await redis.expire(fail_key, ADMIN_LOGIN_WINDOW)
        raise Unauthorized("Invalid admin credentials")

    await redis.delete(fail_key)
    token = secrets.token_urlsafe(32)
    await redis.set(f"admin_session:{token}", "1", ex=ADMIN_SESSION_TTL)
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        max_age=int(ADMIN_SESSION_TTL.total_seconds()),
        **ADMIN_COOKIE_OPTIONS,
    )
    return AdminSessionOut()


@router.post("/logout", status_code=204)
async def admin_logout(request: Request, response: Response, redis: RedisDep) -> None:
    token = request.cookies.get(ADMIN_COOKIE)
    if token:
        await redis.delete(f"admin_session:{token}")
    response.delete_cookie(ADMIN_COOKIE, **ADMIN_COOKIE_OPTIONS)


@router.get("/me", response_model=AdminSessionOut, status_code=200)
async def admin_me(_: AdminDep):
    return AdminSessionOut()


@router.get("/overview", response_model=AdminOverviewOut, status_code=200)
async def admin_overview(_: AdminDep, session: SessionDep):
    total_users = await session.scalar(select(func.count(User.id))) or 0
    students_count = (
        await session.scalar(select(func.count(User.id)).where(User.role == Role.student))
        or 0
    )
    experts_count = (
        await session.scalar(select(func.count(User.id)).where(User.role == Role.expert))
        or 0
    )
    pending_experts_count = (
        await session.scalar(
            select(func.count(ExpertProfile.user_id)).where(
                ExpertProfile.status == ExpertStatus.pending
            )
        )
        or 0
    )
    active_subscriptions_count = (
        await session.scalar(
            select(func.count(Subscription.id)).where(
                Subscription.status == SubscriptionStatus.active
            )
        )
        or 0
    )
    lessons_count = await session.scalar(select(func.count(Lesson.id))) or 0
    live_lessons_count = (
        await session.scalar(
            select(func.count(Lesson.id)).where(
                Lesson.status.in_((LessonStatus.scheduled, LessonStatus.in_progress))
            )
        )
        or 0
    )
    plans_rows = list(
        await session.scalars(
            select(Plan).where(Plan.is_active).order_by(Plan.price_minor, Plan.id)
        )
    )
    plans = [
        PlanOut(
            id=p.id,
            name=p.name,
            period_days=p.period_days,
            lessons_included=p.lessons_included,
            lesson_minutes=p.lesson_minutes,
            price=Money(amount_minor=p.price_minor, currency=p.currency),
        )
        for p in plans_rows
    ]
    return AdminOverviewOut(
        total_users=total_users,
        students_count=students_count,
        experts_count=experts_count,
        pending_experts_count=pending_experts_count,
        active_subscriptions_count=active_subscriptions_count,
        lessons_count=lessons_count,
        live_lessons_count=live_lessons_count,
        plans=plans,
    )


@router.get("/users", response_model=list[AdminUserOut], status_code=200)
async def admin_list_users(
    _: AdminDep,
    session: SessionDep,
    q: Annotated[str | None, Query()] = None,
    role: Annotated[Role | None, Query()] = None,
    status: Annotated[UserStatus | None, Query()] = None,
):
    stmt = select(User).order_by(User.created_at.desc(), User.id).limit(200)
    if role:
        stmt = stmt.where(User.role == role)
    if status:
        stmt = stmt.where(User.status == status)
    users = list(await session.scalars(stmt))
    if not users:
        return []

    user_ids = [u.id for u in users]
    students = {
        s.user_id: s
        for s in await session.scalars(
            select(StudentProfile).where(StudentProfile.user_id.in_(user_ids))
        )
    }
    experts = {
        e.user_id: e
        for e in await session.scalars(
            select(ExpertProfile).where(ExpertProfile.user_id.in_(user_ids))
        )
    }

    needle = q.strip().lower() if q else None
    result: list[AdminUserOut] = []
    for u in users:
        if u.role == Role.student:
            sp = students.get(u.id)
            item = AdminUserOut(
                id=u.id,
                role=u.role,
                status=u.status,
                email=u.email,
                phone=u.phone,
                timezone=u.timezone,
                locale=u.locale,
                created_at=u.created_at,
                display_name=sp.display_name if sp else "—",
                full_name=sp.full_name if sp else "—",
                education_stage=sp.education_stage if sp else None,
                grade_or_year=sp.grade_or_year if sp else None,
            )
        else:
            ep = experts.get(u.id)
            item = AdminUserOut(
                id=u.id,
                role=u.role,
                status=u.status,
                email=u.email,
                phone=u.phone,
                timezone=u.timezone,
                locale=u.locale,
                created_at=u.created_at,
                display_name=ep.display_name if ep else "—",
                full_name=ep.full_name if ep else "—",
                expert_status=ep.status if ep else None,
                headline=ep.headline if ep else None,
                description=ep.description if ep else None,
                education=ep.education if ep else None,
                years_experience=ep.years_experience if ep else None,
                rating_avg=ep.rating_avg if ep else None,
                rating_count=ep.rating_count if ep else None,
            )

        if needle:
            hay = " ".join(
                filter(
                    None,
                    [item.display_name, item.full_name, item.email, item.phone],
                )
            ).lower()
            if needle not in hay:
                continue
        result.append(item)

    return result


@router.patch("/users/{user_id}", response_model=AdminUserOut, status_code=200)
async def admin_update_user(
    user_id: uuid.UUID,
    data: AdminUserUpdateIn,
    _: AdminDep,
    session: SessionDep,
    redis: RedisDep,
):
    user = await session.get(User, user_id, with_for_update=True)
    if user is None:
        raise NotFound("User not found")

    if data.status is not None:
        user.status = data.status
    if data.timezone is not None:
        user.timezone = data.timezone
    if data.locale is not None:
        user.locale = data.locale
    if data.email is not None:
        user.email = data.email
    if data.phone is not None:
        user.phone = data.phone
    if data.new_password is not None:
        user.password_hash = await run_in_threadpool(
            password_hash.hash, data.new_password
        )
        await redis.set(
            password_changed_key(user.id), int(datetime.now(UTC).timestamp())
        )

    if user.role == Role.student:
        sp = await session.get(StudentProfile, user.id, with_for_update=True)
        if sp is not None:
            if data.display_name is not None:
                sp.display_name = data.display_name
            if data.full_name is not None:
                sp.full_name = data.full_name
            if data.education_stage is not None:
                sp.education_stage = data.education_stage
            if data.grade_or_year is not None:
                sp.grade_or_year = data.grade_or_year
    else:
        ep = await session.get(ExpertProfile, user.id, with_for_update=True)
        if ep is not None:
            if data.display_name is not None:
                ep.display_name = data.display_name
            if data.full_name is not None:
                ep.full_name = data.full_name
            if data.expert_status is not None:
                ep.status = data.expert_status
            if data.headline is not None:
                ep.headline = data.headline
            if data.description is not None:
                ep.description = data.description
            if data.education is not None:
                ep.education = data.education
            if data.years_experience is not None:
                ep.years_experience = data.years_experience

    await session.commit()
    return await _build_admin_user_out(session, user)


@router.delete("/users/{user_id}", status_code=204)
async def admin_delete_user(
    user_id: uuid.UUID, _: AdminDep, session: SessionDep, redis: RedisDep
) -> None:
    user = await session.get(User, user_id, with_for_update=True)
    if user is None:
        raise NotFound("User not found")
    user.status = UserStatus.deleted
    await redis.set(password_changed_key(user.id), int(datetime.now(UTC).timestamp()))
    await session.commit()


@router.get("/subscriptions", response_model=list[AdminSubscriptionOut], status_code=200)
async def admin_list_subscriptions(_: AdminDep, session: SessionDep):
    subs = list(
        await session.scalars(
            select(Subscription).order_by(Subscription.created_at.desc()).limit(200)
        )
    )
    if not subs:
        return []
    outs = await subscription_outs(session, subs)
    students = {
        s.user_id: s.display_name
        for s in await session.scalars(
            select(StudentProfile).where(
                StudentProfile.user_id.in_([x.student_id for x in subs])
            )
        )
    }
    return [
        AdminSubscriptionOut(
            **out.model_dump(),
            student_id=sub.student_id,
            student_display_name=students.get(sub.student_id, "—"),
        )
        for sub, out in zip(subs, outs)
    ]


@router.post("/subscriptions", response_model=AdminSubscriptionOut, status_code=201)
async def admin_create_subscription(
    data: AdminSubscriptionCreateIn, _: AdminDep, session: SessionDep
):
    student = await session.get(User, data.student_id)
    if student is None or student.role != Role.student:
        raise invalid_field("student_id", "Student not found")
    expert = await session.get(User, data.expert_id)
    if expert is None or expert.role != Role.expert:
        raise invalid_field("expert_id", "Expert not found")
    plan = await session.get(Plan, data.plan_id)
    if plan is None:
        raise invalid_field("plan_id", "Plan not found")

    now = datetime.now(UTC)
    days = data.period_days or plan.period_days
    lessons_total = data.lessons_total or plan.lessons_included
    sub = Subscription(
        student_id=student.id,
        expert_id=expert.id,
        plan_id=plan.id,
        status=SubscriptionStatus.active,
        lessons_total=lessons_total,
        price_minor=plan.price_minor,
        commission_bps=COMMISSION_BPS,
        starts_at=now,
        ends_at=now + timedelta(days=days),
    )
    session.add(sub)
    await session.commit()
    out = (await subscription_outs(session, [sub]))[0]
    sp = await session.get(StudentProfile, student.id)
    return AdminSubscriptionOut(
        **out.model_dump(),
        student_id=student.id,
        student_display_name=sp.display_name if sp else "—",
    )


@router.post("/subscriptions/{subscription_id}/cancel", status_code=204)
async def admin_cancel_subscription(
    subscription_id: uuid.UUID, _: AdminDep, session: SessionDep
) -> None:
    sub = await session.get(Subscription, subscription_id, with_for_update=True)
    if sub is None:
        raise NotFound("Subscription not found")
    sub.status = SubscriptionStatus.cancelled
    await session.commit()


@router.get("/lessons", response_model=list[AdminLessonOut], status_code=200)
async def admin_list_lessons(
    _: AdminDep,
    session: SessionDep,
    status: Annotated[LessonStatus | None, Query()] = None,
):
    stmt = select(Lesson).order_by(Lesson.start_at.desc(), Lesson.id).limit(200)
    if status:
        stmt = stmt.where(Lesson.status == status)
    lessons = list(await session.scalars(stmt))
    if not lessons:
        return []
    outs = await lesson_outs(session, lessons)
    return [
        AdminLessonOut(
            **out.model_dump(),
            student_id=lesson.student_id,
            subscription_id=lesson.subscription_id,
        )
        for lesson, out in zip(lessons, outs)
    ]


@router.post("/lessons", response_model=AdminLessonOut, status_code=201)
async def admin_create_lesson(
    data: AdminLessonCreateIn, _: AdminDep, session: SessionDep
):
    student = await session.get(User, data.student_id)
    if student is None or student.role != Role.student:
        raise invalid_field("student_id", "Student not found")
    expert = await session.get(User, data.expert_id)
    if expert is None or expert.role != Role.expert:
        raise invalid_field("expert_id", "Expert not found")

    now = datetime.now(UTC)
    start = now if (data.start_now or data.start_at is None) else data.start_at
    end = start + timedelta(minutes=data.duration_minutes)

    lesson = Lesson(
        student_id=student.id,
        expert_id=expert.id,
        subscription_id=data.subscription_id,
        kind=data.kind,
        start_at=start,
        end_at=end,
        status=LessonStatus.scheduled,
        video_mode=data.video_mode,
        zoom_join_url=data.zoom_join_url,
    )
    session.add(lesson)
    await session.commit()
    out = (await lesson_outs(session, [lesson]))[0]
    return AdminLessonOut(
        **out.model_dump(),
        student_id=lesson.student_id,
        subscription_id=lesson.subscription_id,
    )


@router.patch("/lessons/{lesson_id}", response_model=AdminLessonOut, status_code=200)
async def admin_update_lesson(
    lesson_id: uuid.UUID,
    data: AdminLessonUpdateIn,
    _: AdminDep,
    session: SessionDep,
):
    lesson = await session.get(Lesson, lesson_id, with_for_update=True)
    if lesson is None:
        raise NotFound("Lesson not found")

    if data.start_now:
        now = datetime.now(UTC)
        mins = data.duration_minutes or 45
        lesson.start_at = now
        lesson.end_at = now + timedelta(minutes=mins)
        lesson.status = LessonStatus.scheduled
    elif data.start_at is not None:
        mins = data.duration_minutes or int(
            (lesson.end_at - lesson.start_at).total_seconds() // 60
        )
        lesson.start_at = data.start_at
        lesson.end_at = data.start_at + timedelta(minutes=max(5, mins))

    if data.status is not None:
        lesson.status = data.status
    if data.video_mode is not None:
        lesson.video_mode = data.video_mode
    if data.zoom_join_url is not None:
        lesson.zoom_join_url = data.zoom_join_url

    await session.commit()
    out = (await lesson_outs(session, [lesson]))[0]
    return AdminLessonOut(
        **out.model_dump(),
        student_id=lesson.student_id,
        subscription_id=lesson.subscription_id,
    )


@router.delete("/lessons/{lesson_id}", status_code=204)
async def admin_delete_lesson(
    lesson_id: uuid.UUID, _: AdminDep, session: SessionDep
) -> None:
    lesson = await session.get(Lesson, lesson_id, with_for_update=True)
    if lesson is None:
        raise NotFound("Lesson not found")
    await session.execute(
        update(Issue).where(Issue.lesson_id == lesson_id).values(lesson_id=None)
    )
    for model in (Consent, Recording, Review, LessonSettlement):
        await session.execute(delete(model).where(model.lesson_id == lesson_id))
    await session.delete(lesson)
    await session.commit()
