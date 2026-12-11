import { httpRequest } from './httpClient'
import type {
  CursorListResponse,
  ExpertReview,
  LessonCancelResponse,
  LessonItem,
  MaterialItem,
  PlatformJoinResponse,
  RecordingItem,
  ZoomJoinResponse,
} from './types'

export function getLessonById(lessonId: string): Promise<LessonItem> {
  return httpRequest<LessonItem>(`/lessons/${lessonId}`, { method: 'GET' })
}

export function joinLesson(
  lessonId: string,
): Promise<PlatformJoinResponse | ZoomJoinResponse> {
  return httpRequest<PlatformJoinResponse | ZoomJoinResponse>(
    `/lessons/${lessonId}/join`,
    { method: 'POST' },
  )
}

export function cancelLesson(
  lessonId: string,
  reason: string,
): Promise<LessonCancelResponse> {
  return httpRequest<LessonCancelResponse>(`/lessons/${lessonId}/cancel`, {
    method: 'POST',
    body: { reason },
  })
}

export function createStudentReview(payload: {
  lesson_id: string
  rating: number
  text?: string
}): Promise<ExpertReview> {
  return httpRequest<ExpertReview>('/student/me/reviews', {
    method: 'POST',
    body: payload,
  })
}

export function getStudentMaterials(): Promise<
  CursorListResponse<MaterialItem>
> {
  return httpRequest<CursorListResponse<MaterialItem>>(
    '/student/me/materials',
    { method: 'GET' },
  )
}

export function allowLessonRecording(
  lessonId: string,
  grantedBy: 'self' | 'guardian',
): Promise<{ recording_id: string }> {
  return httpRequest<{ recording_id: string }>(
    `/lessons/${lessonId}/recording`,
    {
      method: 'POST',
      body: { granted_by: grantedBy },
    },
  )
}

export function getRecordingSliceUrl(
  recordingId: string,
  part: number,
  index: number,
): Promise<{ url: string; content_type: string; expires_in: number }> {
  return httpRequest<{ url: string; content_type: string; expires_in: number }>(
    `/recordings/${recordingId}/slice-url`,
    {
      method: 'POST',
      body: { part, index },
    },
  )
}

export function stopServerRecording(
  recordingId: string,
): Promise<RecordingItem> {
  return httpRequest<RecordingItem>(`/recordings/${recordingId}/stop`, {
    method: 'POST',
  })
}

export function getStudentRecordings(): Promise<
  CursorListResponse<RecordingItem>
> {
  return httpRequest<CursorListResponse<RecordingItem>>(
    '/student/me/recordings',
    { method: 'GET' },
  )
}

export function getRecordingPlayback(
  recordingId: string,
): Promise<{ url: string; expires_in: number }> {
  return httpRequest<{ url: string; expires_in: number }>(
    `/recordings/${recordingId}/playback`,
    { method: 'GET' },
  )
}

export function deleteServerRecording(recordingId: string): Promise<void> {
  return httpRequest<void>(`/recordings/${recordingId}`, {
    method: 'DELETE',
  })
}
