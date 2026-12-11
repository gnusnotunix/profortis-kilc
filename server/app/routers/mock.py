import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import select

from ..config import settings
from ..deps import CurrentStudent, CurrentUser, SessionDep
from ..errors import AlreadySubscribed, DuplicateRequest, NotFound
from ..models import LessonStatus, Payment, PaymentStatus, Plan, Subscription, SubscriptionStatus, User
from ..middleware.rules import BUSY_STATUSES
from ..schemas import LessonOut, MockResolveIn, PaymentOut
from ..middleware.services import (active_subscription, get_participant_lesson, lesson_outs, payment_out,
    settle)

router = APIRouter(tags=["mock"])


def ensure_mock_mode() -> None:
    if settings.payments_mode != "mock":
        raise NotFound()

@router.post("/mock-payments/{payment_id}/resolve", response_model=PaymentOut, status_code=200)
async def resolve_payment(
    payment_id: uuid.UUID, data: MockResolveIn, user: CurrentStudent, session: SessionDep
):
    ensure_mock_mode()
    await session.execute(select(User.id).where(User.id == user.id).with_for_update())
    payment = await session.scalar(select(Payment)
        .where(Payment.id == payment_id, Payment.student_id == user.id).with_for_update())
    if payment is None:
        raise NotFound("Payment not found")
    now = datetime.now(UTC)
    if payment.status != PaymentStatus.pending or payment.expires_at <= now:
        raise DuplicateRequest("Payment is already closed or has expired")

    subscription = await session.get_one(Subscription, payment.subscription_id)
    payment.status = PaymentStatus(data.outcome)
    if payment.status == PaymentStatus.succeeded:
        if await active_subscription(session, user.id, subscription.expert_id):
            raise AlreadySubscribed()
        plan = await session.get_one(Plan, subscription.plan_id)
        payment.paid_at = now
        subscription.status = SubscriptionStatus.active
        subscription.starts_at = now
        subscription.ends_at = now + timedelta(days=plan.period_days)
    else:
        subscription.status = SubscriptionStatus.cancelled
    await session.commit()
    return payment_out(payment)

@router.post("/mock/lessons/{lesson_id}/complete", response_model=LessonOut, status_code=200)
async def complete_lesson(lesson_id: uuid.UUID, user: CurrentUser, session: SessionDep):
    ensure_mock_mode()
    lesson = await get_participant_lesson(session, lesson_id, user, lock=True)
    if lesson.status not in BUSY_STATUSES:
        raise DuplicateRequest("Lesson is already closed")
    lesson.status = LessonStatus.completed
    await settle(session, lesson)
    await session.commit()
    return (await lesson_outs(session, [lesson]))[0]
