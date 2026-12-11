import uuid
from datetime import UTC, datetime

from fastapi import APIRouter

from ..deps import CurrentUser, SessionDep
from ..errors import Forbidden, OutsideBookingWindow, SubscriptionInactive
from ..models import Lesson, LessonStatus, Subscription, SubscriptionStatus
from ..middleware.rules import FREE_CANCEL, MAX_RESCHEDULES
from ..schemas import LessonCancelIn, LessonCancelOut, LessonOut, LessonRescheduleIn
from ..middleware.services import (get_participant_lesson, lesson_outs, lock_pair, settle,
    subscription_status)
from ..middleware.slots import check_slot

router = APIRouter(prefix="/lessons", tags=["lessons"])


def ensure_upcoming(lesson: Lesson) -> None:
    if lesson.status != LessonStatus.scheduled or lesson.start_at <= datetime.now(UTC):
        raise Forbidden("Only upcoming lessons can be changed")

@router.get("/{lesson_id}", response_model=LessonOut, status_code=200)
async def get_lesson(lesson_id: uuid.UUID, user: CurrentUser, session: SessionDep):
    lesson = await get_participant_lesson(session, lesson_id, user)
    return (await lesson_outs(session, [lesson]))[0]

@router.post("/{lesson_id}/cancel", response_model=LessonCancelOut, status_code=200)
async def cancel_lesson(
    lesson_id: uuid.UUID, data: LessonCancelIn, user: CurrentUser, session: SessionDep
):
    lesson = await get_participant_lesson(session, lesson_id, user, lock=True)
    ensure_upcoming(lesson)
    now = datetime.now(UTC)
    by_student = user.id == lesson.student_id
    forfeited = (by_student and lesson.subscription_id is not None
        and now > lesson.start_at - FREE_CANCEL)

    lesson.status = (LessonStatus.cancelled_by_student if by_student
        else LessonStatus.cancelled_by_expert)
    lesson.cancelled_at = now
    lesson.cancel_reason = data.reason
    if forfeited:
        await settle(session, lesson)
    await session.commit()
    return LessonCancelOut(
        lesson_returned=lesson.subscription_id is not None and not forfeited)

@router.post("/{lesson_id}/reschedule", response_model=LessonOut, status_code=200)
async def reschedule_lesson(
    lesson_id: uuid.UUID, data: LessonRescheduleIn, user: CurrentUser, session: SessionDep
):
    lesson = await get_participant_lesson(session, lesson_id, user)
    await lock_pair(session, lesson.student_id, lesson.expert_id)
    lesson = await get_participant_lesson(session, lesson_id, user, lock=True)
    ensure_upcoming(lesson)
    if (user.id == lesson.student_id and lesson.subscription_id
            and datetime.now(UTC) > lesson.start_at - FREE_CANCEL):
        raise Forbidden("It is too late to reschedule this lesson")
    if lesson.reschedule_count >= MAX_RESCHEDULES:
        raise Forbidden("This lesson cannot be rescheduled again")

    length = lesson.end_at - lesson.start_at
    if lesson.subscription_id:
        subscription = await session.get_one(Subscription, lesson.subscription_id)
        if subscription_status(subscription) != SubscriptionStatus.active:
            raise SubscriptionInactive()
        if data.new_start_at + length > subscription.ends_at:
            raise OutsideBookingWindow("Lesson is after the subscription ends")
    await check_slot(session, lesson.student_id, lesson.expert_id, data.new_start_at,
        int(length.total_seconds() // 60), exclude_lesson_id=lesson.id)

    lesson.start_at = data.new_start_at
    lesson.end_at = data.new_start_at + length
    lesson.reschedule_count += 1
    await session.commit()
    return (await lesson_outs(session, [lesson]))[0]
