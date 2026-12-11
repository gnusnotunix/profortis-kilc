import base64
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime

from pydantic import BaseModel
from redis.asyncio import Redis
from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..errors import DuplicateRequest, InvalidRequest, NotFound
from ..models import (EducationStage, ExpertProfession, ExpertProfile, ExpertStatus, Lesson,
    LessonSettlement, LessonStatus, Material, Payment, Plan, Profession, Review, ReviewStatus,
    StudentProfile, Subscription, SubscriptionStatus, User, UserStatus)
from .rules import BUSY_STATUSES, CURRENCY, FREE_CANCEL, IDEMPOTENCY_TTL, JOIN_WINDOW
from ..schemas import (CancelPolicy, ExpertRef, LessonOut, LessonQuery, MaterialOut, Money,
    PageQuery, PaymentOut, PlanRef, ProfessionRef, ReviewOut, StudentRef, SubscriptionOut)


def invalid_field(field: str, message: str) -> InvalidRequest:
    return InvalidRequest(message,
        details={"fields": [{"in": "body", "field": field, "message": message}]})


def decode_cursor(cursor: str | None) -> int:
    if cursor is None:
        return 0
    try:
        offset = int(base64.urlsafe_b64decode(cursor.encode()).decode())
    except ValueError:
        raise invalid_field("cursor", "Invalid cursor")
    if not 0 <= offset <= 1_000_000_000:
        raise invalid_field("cursor", "Invalid cursor")
    return offset

def cut_page(rows: list, offset: int, limit: int) -> tuple[list, str | None]:
    if len(rows) <= limit:
        return rows, None
    return rows[:limit], base64.urlsafe_b64encode(str(offset + limit).encode()).decode()

async def paginate(
    session: AsyncSession, stmt: Select, query: PageQuery | LessonQuery
) -> tuple[list, str | None]:
    offset = decode_cursor(query.cursor)
    rows = await session.scalars(stmt.offset(offset).limit(query.limit + 1))
    return cut_page(list(rows), offset, query.limit)


async def idempotent[T: BaseModel](
    redis: Redis, scope: str, model: type[T], action: Callable[[], Awaitable[T]]
) -> T:
    key = f"idem:{scope}"
    if not await redis.set(key, "", ex=IDEMPOTENCY_TTL, nx=True):
        stored = await redis.get(key)
        if not stored:
            raise DuplicateRequest("This request is still being processed")
        return model.model_validate_json(stored)
    try:
        result = await action()
    except BaseException:
        await redis.delete(key)
        raise
    await redis.set(key, result.model_dump_json(), ex=IDEMPOTENCY_TTL)
    return result


def visible_experts() -> Select:
    return (select(ExpertProfile)
        .join(User, User.id == ExpertProfile.user_id)
        .where(ExpertProfile.status == ExpertStatus.approved, User.status == UserStatus.active))

async def get_visible_expert(session: AsyncSession, expert_id: uuid.UUID) -> ExpertProfile:
    expert = await session.scalar(
        visible_experts().where(ExpertProfile.user_id == expert_id))
    if expert is None:
        raise NotFound("Expert not found")
    return expert

async def lock_pair(session: AsyncSession, student_id: uuid.UUID, expert_id: uuid.UUID) -> None:
    await session.execute(select(User.id).where(User.id == student_id).with_for_update())
    locked = await session.scalar(visible_experts()
        .where(ExpertProfile.user_id == expert_id)
        .with_for_update(of=ExpertProfile))
    if locked is None:
        raise NotFound("Expert not found")


async def professions_by_expert(
    session: AsyncSession, expert_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[ProfessionRef]]:
    result = {expert_id: [] for expert_id in expert_ids}
    rows = await session.execute(
        select(ExpertProfession.expert_id, Profession.slug, Profession.title)
        .join(Profession, Profession.id == ExpertProfession.profession_id)
        .where(ExpertProfession.expert_id.in_(expert_ids), Profession.is_active)
        .order_by(Profession.title))
    for expert_id, slug, title in rows:
        result[expert_id].append(ProfessionRef(slug=slug, title=title))
    return result


async def get_participant_lesson(
    session: AsyncSession, lesson_id: uuid.UUID, user: User, lock: bool = False
) -> Lesson:
    stmt = select(Lesson).where(
        Lesson.id == lesson_id,
        or_(Lesson.student_id == user.id, Lesson.expert_id == user.id),
    )
    if lock:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    lesson = await session.scalar(stmt)
    if lesson is None:
        raise NotFound("Lesson not found")
    return lesson

def can_join(lesson: Lesson, now: datetime) -> bool:
    return (lesson.status in BUSY_STATUSES
        and lesson.start_at - JOIN_WINDOW <= now <= lesson.end_at + JOIN_WINDOW)

async def lesson_outs(session: AsyncSession, lessons: list[Lesson]) -> list[LessonOut]:
    experts = dict((await session.execute(
        select(ExpertProfile.user_id, ExpertProfile.display_name)
        .where(ExpertProfile.user_id.in_([x.expert_id for x in lessons])))).all())
    students = dict((await session.execute(
        select(StudentProfile.user_id, StudentProfile.display_name)
        .where(StudentProfile.user_id.in_([x.student_id for x in lessons])))).all())
    now = datetime.now(UTC)
    return [
        LessonOut(
            id=x.id,
            kind=x.kind,
            status=x.status,
            start_at=x.start_at,
            end_at=x.end_at,
            expert=ExpertRef(id=x.expert_id, display_name=experts[x.expert_id]),
            student=StudentRef(display_name=students[x.student_id]),
            video_mode=x.video_mode,
            can_join=can_join(x, now),
            join_opens_at=x.start_at - JOIN_WINDOW,
            cancel_policy=CancelPolicy(
                free_cancel_until=x.start_at - FREE_CANCEL,
                would_forfeit_lesson_now=x.subscription_id is not None
                    and x.status == LessonStatus.scheduled
                    and now > x.start_at - FREE_CANCEL,
            ),
        )
        for x in lessons
    ]

async def list_lessons(
    session: AsyncSession, stmt: Select, query: LessonQuery
) -> tuple[list[LessonOut], str | None]:
    if query.status:
        stmt = stmt.where(Lesson.status == query.status)
    if query.from_:
        stmt = stmt.where(Lesson.start_at >= query.from_)
    if query.to:
        stmt = stmt.where(Lesson.start_at < query.to)
    lessons, cursor = await paginate(session, stmt.order_by(Lesson.start_at, Lesson.id), query)
    return await lesson_outs(session, lessons), cursor


def subscription_status(subscription: Subscription) -> SubscriptionStatus:
    if (subscription.status == SubscriptionStatus.active
            and subscription.ends_at <= datetime.now(UTC)):
        return SubscriptionStatus.expired
    return subscription.status

async def lesson_counts(
    session: AsyncSession, subscription_ids: list[uuid.UUID]
) -> dict[uuid.UUID, tuple[int, int, datetime | None]]:
    forfeited = and_(
        Lesson.status == LessonStatus.cancelled_by_student,
        Lesson.cancelled_at > Lesson.start_at - FREE_CANCEL,
    )
    used = or_(
        Lesson.status.in_((LessonStatus.completed, LessonStatus.no_show_student)), forfeited)
    rows = await session.execute(
        select(
            Lesson.subscription_id,
            func.count().filter(used),
            func.count().filter(Lesson.status.in_(BUSY_STATUSES)),
            func.min(Lesson.start_at).filter(
                Lesson.status == LessonStatus.scheduled, Lesson.start_at > datetime.now(UTC)),
        )
        .where(Lesson.subscription_id.in_(subscription_ids))
        .group_by(Lesson.subscription_id))
    return {row[0]: (row[1], row[2], row[3]) for row in rows}

async def subscription_outs(
    session: AsyncSession, subscriptions: list[Subscription]
) -> list[SubscriptionOut]:
    experts = dict((await session.execute(
        select(ExpertProfile.user_id, ExpertProfile.display_name)
        .where(ExpertProfile.user_id.in_([x.expert_id for x in subscriptions])))).all())
    plans = {plan.id: plan for plan in await session.scalars(
        select(Plan).where(Plan.id.in_([x.plan_id for x in subscriptions])))}
    counts = await lesson_counts(session, [x.id for x in subscriptions])
    result = []
    for x in subscriptions:
        used, scheduled, next_at = counts.get(x.id, (0, 0, None))
        plan = plans[x.plan_id]
        result.append(SubscriptionOut(
            id=x.id,
            status=subscription_status(x),
            expert=ExpertRef(id=x.expert_id, display_name=experts[x.expert_id]),
            plan=PlanRef(id=plan.id, name=plan.name),
            price=Money(amount_minor=x.price_minor, currency=plan.currency),
            lessons_total=x.lessons_total,
            lessons_used=used,
            lessons_scheduled=scheduled,
            lessons_remaining=max(0, x.lessons_total - used - scheduled),
            starts_at=x.starts_at,
            ends_at=x.ends_at,
            next_lesson_at=next_at,
        ))
    return result

async def active_subscription(
    session: AsyncSession, student_id: uuid.UUID, expert_id: uuid.UUID
) -> Subscription | None:
    return await session.scalar(select(Subscription).where(
        Subscription.student_id == student_id,
        Subscription.expert_id == expert_id,
        Subscription.status == SubscriptionStatus.active,
        Subscription.ends_at > datetime.now(UTC),
    ).limit(1))


async def settle(session: AsyncSession, lesson: Lesson) -> None:
    if lesson.subscription_id is None:
        return
    subscription = await session.get_one(Subscription, lesson.subscription_id)
    gross = subscription.price_minor // subscription.lessons_total
    commission = gross * subscription.commission_bps // 10_000
    session.add(LessonSettlement(
        lesson_id=lesson.id,
        expert_id=lesson.expert_id,
        gross_minor=gross,
        commission_minor=commission,
        expert_share_minor=gross - commission,
    ))


def payment_out(payment: Payment) -> PaymentOut:
    return PaymentOut(
        id=payment.id,
        subscription_id=payment.subscription_id,
        amount=Money(amount_minor=payment.amount_minor, currency=payment.currency or CURRENCY),
        status=payment.status,
        is_mock=payment.is_mock,
        created_at=payment.created_at,
        paid_at=payment.paid_at,
    )

def material_out(material: Material) -> MaterialOut:
    return MaterialOut(
        id=material.id,
        title=material.title,
        kind=material.kind,
        url=material.url,
        mime_type=material.mime_type,
        size_bytes=material.size_bytes,
        created_at=material.created_at,
    )


def student_label(profile: StudentProfile) -> str:
    if not profile.grade_or_year.isdigit():
        return f"Студент, {profile.grade_or_year}"
    unit = "класс" if profile.education_stage == EducationStage.school else "курс"
    return f"Студент, {profile.grade_or_year} {unit}"

async def list_reviews(
    session: AsyncSession, expert_id: uuid.UUID, query: PageQuery
) -> tuple[list[ReviewOut], str | None]:
    reviews, cursor = await paginate(session, select(Review)
        .where(Review.expert_id == expert_id, Review.status == ReviewStatus.visible)
        .order_by(Review.created_at.desc(), Review.id), query)
    profiles = {p.user_id: p for p in await session.scalars(
        select(StudentProfile).where(StudentProfile.user_id.in_([r.student_id for r in reviews])))}
    items = [
        ReviewOut(id=r.id, rating=r.rating, text=r.text, created_at=r.created_at,
            student_label=student_label(profiles[r.student_id]))
        for r in reviews
    ]
    return items, cursor
