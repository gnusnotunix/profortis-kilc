import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..errors import OutsideBookingWindow, SlotUnavailable
from ..models import AvailabilityException, AvailabilityRule, ExceptionKind, Lesson, User
from .rules import BUSY_STATUSES, MIN_LEAD


@dataclass
class Schedule:
    timezone: str
    rules: list[AvailabilityRule] = field(default_factory=list)
    exceptions: list[AvailabilityException] = field(default_factory=list)
    busy: list[tuple[datetime, datetime]] = field(default_factory=list)


def free_slots(
    schedule: Schedule, start: datetime, end: datetime, minutes: int, now: datetime
) -> list[datetime]:
    zone = ZoneInfo(schedule.timezone)
    length = timedelta(minutes=minutes)
    earliest = max(start, now + MIN_LEAD)

    windows = [(e.start_at, e.end_at) for e in schedule.exceptions
        if e.kind == ExceptionKind.extra_slot]
    day = start.astimezone(zone).date() - timedelta(days=1)
    while day <= end.astimezone(zone).date():
        windows += [
            (datetime.combine(day, rule.start_time, tzinfo=zone).astimezone(UTC),
             datetime.combine(day, rule.end_time, tzinfo=zone).astimezone(UTC))
            for rule in schedule.rules if rule.weekday == day.weekday()
        ]
        day += timedelta(days=1)

    blocked = schedule.busy + [(e.start_at, e.end_at) for e in schedule.exceptions
        if e.kind == ExceptionKind.time_off]

    result = set()
    for opens, closes in windows:
        skipped = max(0, -((opens - earliest) // length))
        slot = opens + skipped * length
        while slot < end and slot + length <= closes:
            if not any(slot < to and slot + length > since for since, to in blocked):
                result.add(slot)
            slot += length
    return sorted(result)


async def load_schedules(
    session: AsyncSession, expert_ids: list[uuid.UUID], start: datetime, end: datetime,
    exclude_lesson_id: uuid.UUID | None = None,
) -> dict[uuid.UUID, Schedule]:
    users = await session.execute(
        select(User.id, User.timezone).where(User.id.in_(expert_ids)))
    schedules = {user_id: Schedule(timezone) for user_id, timezone in users}
    until = end + timedelta(days=1)

    for rule in await session.scalars(
        select(AvailabilityRule).where(AvailabilityRule.expert_id.in_(expert_ids))
    ):
        schedules[rule.expert_id].rules.append(rule)

    for exception in await session.scalars(
        select(AvailabilityException).where(
            AvailabilityException.expert_id.in_(expert_ids),
            AvailabilityException.end_at > start,
            AvailabilityException.start_at < until,
        )
    ):
        schedules[exception.expert_id].exceptions.append(exception)

    lessons = select(Lesson.expert_id, Lesson.start_at, Lesson.end_at).where(
        Lesson.expert_id.in_(expert_ids),
        Lesson.status.in_(BUSY_STATUSES),
        Lesson.end_at > start,
        Lesson.start_at < until,
    )
    if exclude_lesson_id:
        lessons = lessons.where(Lesson.id != exclude_lesson_id)
    for expert_id, since, to in await session.execute(lessons):
        schedules[expert_id].busy.append((since, to))

    return schedules


async def check_slot(
    session: AsyncSession, student_id: uuid.UUID, expert_id: uuid.UUID, start_at: datetime,
    minutes: int, exclude_lesson_id: uuid.UUID | None = None,
) -> None:
    now = datetime.now(UTC)
    if start_at < now + MIN_LEAD:
        raise OutsideBookingWindow()

    end_at = start_at + timedelta(minutes=minutes)
    schedules = await load_schedules(session, [expert_id], start_at, end_at, exclude_lesson_id)
    if start_at not in free_slots(
        schedules[expert_id], start_at, start_at + timedelta(seconds=1), minutes, now
    ):
        raise SlotUnavailable()

    overlap = select(Lesson.id).where(
        Lesson.student_id == student_id,
        Lesson.status.in_(BUSY_STATUSES),
        Lesson.start_at < end_at,
        Lesson.end_at > start_at,
    )
    if exclude_lesson_id:
        overlap = overlap.where(Lesson.id != exclude_lesson_id)
    if await session.scalar(overlap.limit(1)):
        raise SlotUnavailable("You already have a lesson at this time")
