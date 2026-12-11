import { httpRequest } from './httpClient'
import type {
  AvailabilityExceptionItem,
  AvailabilityRuleItem,
  CursorListResponse,
  EarningsLessonItem,
  EarningsResponse,
  ExpertReview,
  ExpertStudentDetailItem,
  ExpertStudentItem,
  LessonItem,
  MaterialItem,
} from './types'

// ============================================================================
// API ЭКСПЕРТА (server/app/routers/experts.py)
// ============================================================================

export function getExpertLessons(): Promise<CursorListResponse<LessonItem>> {
  return httpRequest('/expert/me/lessons', { method: 'GET' })
}

export function getExpertAvailability(): Promise<{
  rules: AvailabilityRuleItem[]
}> {
  return httpRequest('/expert/me/availability', { method: 'GET' })
}

export function replaceExpertAvailability(
  rules: AvailabilityRuleItem[],
): Promise<{ rules: AvailabilityRuleItem[] }> {
  return httpRequest('/expert/me/availability', {
    method: 'PUT',
    body: { rules },
  })
}

export function createAvailabilityException(payload: {
  start_at: string
  end_at: string
  kind: 'time_off' | 'extra_slot'
}): Promise<AvailabilityExceptionItem> {
  return httpRequest('/expert/me/availability/exceptions', {
    method: 'POST',
    body: payload,
  })
}

export function deleteAvailabilityException(id: string): Promise<void> {
  return httpRequest(`/expert/me/availability/exceptions/${id}`, {
    method: 'DELETE',
  })
}

export function getExpertStudents(): Promise<
  CursorListResponse<ExpertStudentItem>
> {
  return httpRequest('/expert/me/students', { method: 'GET' })
}

export function getExpertStudentDetail(
  studentId: string,
): Promise<ExpertStudentDetailItem> {
  return httpRequest(`/expert/me/students/${studentId}`, { method: 'GET' })
}

export function getExpertMaterials(): Promise<
  CursorListResponse<MaterialItem>
> {
  return httpRequest('/expert/me/materials', { method: 'GET' })
}

export function getExpertReviews(): Promise<CursorListResponse<ExpertReview>> {
  return httpRequest('/expert/me/reviews', { method: 'GET' })
}

export function getExpertEarnings(): Promise<EarningsResponse> {
  return httpRequest('/expert/me/earnings', { method: 'GET' })
}

export function getExpertEarningsLessons(): Promise<
  CursorListResponse<EarningsLessonItem>
> {
  return httpRequest('/expert/me/earnings/lessons', { method: 'GET' })
}
