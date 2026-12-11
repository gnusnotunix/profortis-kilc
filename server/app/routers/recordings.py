import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from ..deps import CurrentStudent, SessionDep
from ..errors import ConsentRequired, Forbidden, LegalHold, NotFound
from ..models import (Consent, ConsentType, GrantedBy, Issue, IssueStatus, Lesson, Recording,
    RecordingStatus, StudentProfile)
from ..middleware.rules import BUSY_STATUSES, RECORDING_RETENTION, RECORDING_TERMS_VERSION
from ..schemas import Page, PageQuery, RecordingCreatedOut, RecordingIn, RecordingOut, age
from ..middleware.services import get_participant_lesson, paginate

router = APIRouter(tags=["recordings"])


@router.post("/lessons/{lesson_id}/recording", response_model=RecordingCreatedOut, status_code=201)
async def allow_recording(
    lesson_id: uuid.UUID, data: RecordingIn, user: CurrentStudent, session: SessionDep
):
    lesson = await get_participant_lesson(session, lesson_id, user, lock=True)
    now = datetime.now(UTC)
    if lesson.status not in BUSY_STATUSES or lesson.end_at <= now:
        raise Forbidden("This lesson can no longer be recorded")

    profile = await session.get_one(StudentProfile, user.id)
    required = GrantedBy.guardian if age(profile.date_of_birth) < 18 else GrantedBy.self_
    if data.granted_by != required:
        raise ConsentRequired(details={"granted_by": required})

    recording = await session.scalar(select(Recording).where(
        Recording.lesson_id == lesson.id, Recording.status != RecordingStatus.deleted).limit(1))
    if recording is None:
        session.add(Consent(user_id=user.id, type=ConsentType.recording, lesson_id=lesson.id,
            granted_by=data.granted_by, text_version=RECORDING_TERMS_VERSION, granted_at=now))
        recording = Recording(lesson_id=lesson.id, student_id=user.id,
            status=RecordingStatus.recording, retention_until=lesson.end_at + RECORDING_RETENTION)
        session.add(recording)
        await session.commit()
    return RecordingCreatedOut(recording_id=recording.id)

@router.get("/student/me/recordings", response_model=Page[RecordingOut], status_code=200)
async def get_my_recordings(
    query: Annotated[PageQuery, Query()], user: CurrentStudent, session: SessionDep
):
    recordings, cursor = await paginate(session, select(Recording)
        .where(Recording.student_id == user.id, Recording.status != RecordingStatus.deleted)
        .order_by(Recording.created_at.desc(), Recording.id), query)
    items = [
        RecordingOut(id=r.id, lesson_id=r.lesson_id, status=r.status, duration_s=r.duration_s,
            retention_until=r.retention_until, created_at=r.created_at)
        for r in recordings
    ]
    return Page(items=items, next_cursor=cursor)

@router.delete("/recordings/{recording_id}", status_code=204)
async def delete_recording(recording_id: uuid.UUID, user: CurrentStudent, session: SessionDep):
    recording = await session.get(Recording, recording_id, with_for_update=True)
    if (recording is None or recording.student_id != user.id
            or recording.status == RecordingStatus.deleted):
        raise NotFound("Recording not found")
    await session.get_one(Lesson, recording.lesson_id, with_for_update=True)
    if await session.scalar(select(Issue.id).where(
        Issue.lesson_id == recording.lesson_id,
        Issue.status.in_((IssueStatus.open, IssueStatus.in_review)),
    ).limit(1)):
        raise LegalHold()
    recording.status = RecordingStatus.deleted
    await session.commit()
