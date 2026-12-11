import uuid
from datetime import UTC, datetime

from fastapi import APIRouter

from ..deps import CurrentStudent, SessionDep
from ..errors import Forbidden, NotFound
from ..models import Lesson, Recording, RecordingStatus, User
from ..middleware.rules import PLAYBACK_URL_TTL, SLICE_URL_TTL
from ..schemas import PlaybackOut, RecordingOut, SliceIn, SliceUrlOut
from ..middleware.services import can_join
from ..middleware.storage import BUCKET, CONTENT_TYPE, recording_key, s3, slice_key
from ..workers.worker import celery_app

router = APIRouter(prefix="/recordings", tags=["recordings"])


async def get_own_recording(
    session: SessionDep, recording_id: uuid.UUID, user: User, lock: bool = False
) -> Recording:
    recording = await session.get(Recording, recording_id, with_for_update=lock)
    if (recording is None or recording.student_id != user.id
            or recording.status == RecordingStatus.deleted):
        raise NotFound("Recording not found")
    return recording

@router.post("/{recording_id}/slice-url", response_model=SliceUrlOut, status_code=200)
async def get_slice_url(
    recording_id: uuid.UUID, data: SliceIn, user: CurrentStudent, session: SessionDep
):
    recording = await get_own_recording(session, recording_id, user)
    lesson = await session.get_one(Lesson, recording.lesson_id)
    if recording.status != RecordingStatus.recording or not can_join(lesson, datetime.now(UTC)):
        raise Forbidden("This lesson can no longer be recorded")
    url = s3.generate_presigned_url("put_object", Params={
        "Bucket": BUCKET,
        "Key": slice_key(recording.id, data.part, data.index),
        "ContentType": CONTENT_TYPE,
    }, ExpiresIn=SLICE_URL_TTL)
    return SliceUrlOut(url=url, content_type=CONTENT_TYPE, expires_in=SLICE_URL_TTL)

@router.post("/{recording_id}/stop", response_model=RecordingOut, status_code=202)
async def stop_recording(recording_id: uuid.UUID, user: CurrentStudent, session: SessionDep):
    recording = await get_own_recording(session, recording_id, user, lock=True)
    if recording.status == RecordingStatus.recording:
        recording.status = RecordingStatus.finalizing
        await session.commit()
        celery_app.send_task("recordings.finalize", args=[str(recording.id)])
    return RecordingOut.model_validate(recording, from_attributes=True)

@router.get("/{recording_id}/playback", response_model=PlaybackOut, status_code=200)
async def get_playback(recording_id: uuid.UUID, user: CurrentStudent, session: SessionDep):
    recording = await get_own_recording(session, recording_id, user)
    if (recording.status not in (RecordingStatus.ready, RecordingStatus.partial)
            or recording.retention_until is not None
            and recording.retention_until <= datetime.now(UTC)):
        raise NotFound("Recording not found")
    url = s3.generate_presigned_url("get_object", Params={
        "Bucket": BUCKET, "Key": recording_key(recording.id),
    }, ExpiresIn=PLAYBACK_URL_TTL)
    return PlaybackOut(url=url, expires_in=PLAYBACK_URL_TTL)
