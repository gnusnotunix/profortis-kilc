import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Header, Query
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from ..config import settings
from ..deps import CurrentStudent, RedisDep, SessionDep
from ..errors import (AlreadyBookedIntro, AlreadySubscribed, DuplicateRequest, Forbidden,
    InternalError, NoLessonsLeft, NotFound, OutsideBookingWindow, SubscriptionInactive)
from ..models import (ExpertProfile, Lesson, LessonKind, LessonStatus, Material, MaterialShare,
    Payment, PaymentStatus, Plan, Review, StudentProfile, Subscription, SubscriptionStatus, User)
from ..middleware.rules import COMMISSION_BPS, INTRO_TAKEN_STATUSES, LESSON_MINUTES, PAYMENT_TTL
from ..schemas import (CheckoutIn, CheckoutOut, LessonIn, LessonOut, LessonQuery, MaterialOut,
    Page, PageQuery, PaymentOut, ReviewIn, ReviewOut, StudentProfileIn, StudentProfileOut,
    SubscriptionOut)
from ..middleware.services import (active_subscription, idempotent, lesson_counts, lesson_outs,
    list_lessons, lock_pair, material_out, paginate, payment_out, student_label,
    subscription_outs, subscription_status)
from ..middleware.slots import check_slot

router = APIRouter(prefix="/student/me", tags=["student"])

IdempotencyKey = Annotated[uuid.UUID, Header()]


def profile_out(profile: StudentProfile, user: User) -> StudentProfileOut:
    return StudentProfileOut(full_name=profile.full_name, display_name=profile.display_name,
        education_stage=profile.education_stage, grade_or_year=profile.grade_or_year,
        timezone=user.timezone, locale=user.locale)

@router.get("/profile", response_model=StudentProfileOut, status_code=200)
async def get_my_profile(user: CurrentStudent, session: SessionDep):
    return profile_out(await session.get_one(StudentProfile, user.id), user)

@router.put("/profile", response_model=StudentProfileOut, status_code=200)
async def update_my_profile(data: StudentProfileIn, user: CurrentStudent, session: SessionDep):
    profile = await session.get_one(StudentProfile, user.id)
    for name in ("full_name", "display_name", "education_stage", "grade_or_year"):
        setattr(profile, name, getattr(data, name))
    user.timezone = data.timezone
    user.locale = data.locale
    await session.commit()
    return profile_out(profile, user)


@router.get("/lessons", response_model=Page[LessonOut], status_code=200)
async def get_my_lessons(
    query: Annotated[LessonQuery, Query()], user: CurrentStudent, session: SessionDep
):
    items, cursor = await list_lessons(
        session, select(Lesson).where(Lesson.student_id == user.id), query)
    return Page(items=items, next_cursor=cursor)

@router.post("/lessons", response_model=LessonOut, status_code=201)
async def book_lesson(
    data: LessonIn, idempotency_key: IdempotencyKey, user: CurrentStudent, session: SessionDep,
    redis: RedisDep,
):
    async def book() -> LessonOut:
        await lock_pair(session, user.id, data.expert_id)
        subscription = None
        minutes = LESSON_MINUTES

        if data.kind == LessonKind.regular:
            subscription = await session.scalar(select(Subscription).where(
                Subscription.id == data.subscription_id, Subscription.student_id == user.id,
                Subscription.expert_id == data.expert_id,
            ).with_for_update())
            if subscription is None:
                raise NotFound("Subscription not found")
            if subscription_status(subscription) != SubscriptionStatus.active:
                raise SubscriptionInactive()
            counts = await lesson_counts(session, [subscription.id])
            used, scheduled, _ = counts.get(subscription.id, (0, 0, None))
            if used + scheduled >= subscription.lessons_total:
                raise NoLessonsLeft()
            minutes = (await session.get_one(Plan, subscription.plan_id)).lesson_minutes
            ends_at = data.start_at + timedelta(minutes=minutes)
            if subscription.ends_at is None or ends_at > subscription.ends_at:
                raise OutsideBookingWindow("Lesson is after the subscription ends")
        elif await session.scalar(select(Lesson.id).where(
            Lesson.student_id == user.id, Lesson.expert_id == data.expert_id,
            Lesson.kind == LessonKind.intro, Lesson.status.in_(INTRO_TAKEN_STATUSES),
        ).limit(1)):
            raise AlreadyBookedIntro()

        await check_slot(session, user.id, data.expert_id, data.start_at, minutes)
        lesson = Lesson(
            student_id=user.id,
            expert_id=data.expert_id,
            subscription_id=subscription.id if subscription else None,
            kind=data.kind,
            start_at=data.start_at,
            end_at=data.start_at + timedelta(minutes=minutes),
            status=LessonStatus.scheduled,
        )
        session.add(lesson)
        await session.commit()
        return (await lesson_outs(session, [lesson]))[0]

    return await idempotent(redis, f"{user.id}:lessons:{idempotency_key}", LessonOut, book)


@router.get("/subscriptions", response_model=Page[SubscriptionOut], status_code=200)
async def get_my_subscriptions(
    query: Annotated[PageQuery, Query()], user: CurrentStudent, session: SessionDep
):
    subscriptions, cursor = await paginate(session, select(Subscription)
        .where(Subscription.student_id == user.id,
            Subscription.status != SubscriptionStatus.cancelled)
        .order_by(Subscription.created_at.desc(), Subscription.id), query)
    return Page(items=await subscription_outs(session, subscriptions), next_cursor=cursor)

@router.get("/subscriptions/{subscription_id}", response_model=SubscriptionOut, status_code=200)
async def get_my_subscription(
    subscription_id: uuid.UUID, user: CurrentStudent, session: SessionDep
):
    subscription = await session.get(Subscription, subscription_id)
    if subscription is None or subscription.student_id != user.id:
        raise NotFound("Subscription not found")
    return (await subscription_outs(session, [subscription]))[0]


@router.post("/checkout", response_model=CheckoutOut, status_code=201)
async def checkout(
    data: CheckoutIn, idempotency_key: IdempotencyKey, user: CurrentStudent, session: SessionDep,
    redis: RedisDep,
):
    async def create() -> CheckoutOut:
        if settings.payments_mode != "mock":
            raise InternalError("Live payments are not available yet")
        await lock_pair(session, user.id, data.expert_id)
        plan = await session.get(Plan, data.plan_id)
        if plan is None or not plan.is_active:
            raise NotFound("Plan not found")
        if await active_subscription(session, user.id, data.expert_id):
            raise AlreadySubscribed()

        subscription = Subscription(
            student_id=user.id,
            expert_id=data.expert_id,
            plan_id=plan.id,
            status=SubscriptionStatus.pending_payment,
            lessons_total=plan.lessons_included,
            price_minor=plan.price_minor,
            commission_bps=COMMISSION_BPS,
        )
        session.add(subscription)
        await session.flush()
        payment_id = uuid.uuid4()
        checkout_url = f"/mock-pay/{payment_id}"
        expires_at = datetime.now(UTC) + PAYMENT_TTL
        payment = Payment(
            id=payment_id,
            student_id=user.id,
            subscription_id=subscription.id,
            amount_minor=plan.price_minor,
            currency=plan.currency,
            status=PaymentStatus.pending,
            is_mock=True,
            checkout_url=checkout_url,
            expires_at=expires_at,
        )
        session.add(payment)
        await session.commit()
        return CheckoutOut(subscription_id=subscription.id, payment_id=payment_id,
            status=subscription.status, is_mock=True,
            checkout_url=checkout_url, expires_at=expires_at)

    return await idempotent(redis, f"{user.id}:checkout:{idempotency_key}", CheckoutOut, create)

@router.get("/payments", response_model=Page[PaymentOut], status_code=200)
async def get_my_payments(
    query: Annotated[PageQuery, Query()], user: CurrentStudent, session: SessionDep
):
    payments, cursor = await paginate(session, select(Payment)
        .where(Payment.student_id == user.id)
        .order_by(Payment.created_at.desc(), Payment.id), query)
    return Page(items=[payment_out(p) for p in payments], next_cursor=cursor)


@router.get("/materials", response_model=Page[MaterialOut], status_code=200)
async def get_my_materials(
    query: Annotated[PageQuery, Query()], user: CurrentStudent, session: SessionDep
):
    materials, cursor = await paginate(session, select(Material)
        .join(MaterialShare, MaterialShare.material_id == Material.id)
        .where(MaterialShare.student_id == user.id)
        .order_by(Material.created_at.desc(), Material.id), query)
    return Page(items=[material_out(m) for m in materials], next_cursor=cursor)


@router.post("/reviews", response_model=ReviewOut, status_code=201)
async def create_review(data: ReviewIn, user: CurrentStudent, session: SessionDep):
    lesson = await session.get(Lesson, data.lesson_id)
    if lesson is None or lesson.student_id != user.id:
        raise NotFound("Lesson not found")
    if lesson.status != LessonStatus.completed:
        raise Forbidden("Only completed lessons can be reviewed")

    review = Review(lesson_id=lesson.id, student_id=user.id, expert_id=lesson.expert_id,
        rating=data.rating, text=data.text)
    session.add(review)
    try:
        await session.flush()
    except IntegrityError:
        raise DuplicateRequest("This lesson already has a review")
    await session.execute(update(ExpertProfile)
        .where(ExpertProfile.user_id == lesson.expert_id)
        .values(
            rating_avg=(ExpertProfile.rating_avg * ExpertProfile.rating_count + data.rating)
                / (ExpertProfile.rating_count + 1),
            rating_count=ExpertProfile.rating_count + 1,
        ))
    await session.commit()
    profile = await session.get_one(StudentProfile, user.id)
    return ReviewOut(id=review.id, rating=review.rating, text=review.text, created_at=review.created_at,
        student_label=student_label(profile))
