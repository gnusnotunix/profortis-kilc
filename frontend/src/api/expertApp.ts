import { IS_MOCK_API } from './auth'
import { httpRequest } from './httpClient'
import type {
  AvailabilityExceptionItem,
  AvailabilityRuleItem,
  CursorListResponse,
  EarningsLessonItem,
  EarningsResponse,
  ExpertProfileData,
  ExpertReview,
  ExpertStudentDetailItem,
  ExpertStudentItem,
  LessonCancelResponse,
  LessonItem,
  LessonStatus,
  MaterialItem,
  UpdateExpertProfileRequest,
} from './types'

export async function getMyExpertProfile(): Promise<ExpertProfileData> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return {
      headline: 'Карьерный консультант',
      description: 'Помогаю выбрать профессию и выстроить план развития.',
      education: 'МГУ, психология',
      languages: ['ru'],
      professions: [],
    }
  }
  return httpRequest<ExpertProfileData>('/expert/me/profile', { method: 'GET' })
}

export async function updateMyExpertProfile(
  payload: UpdateExpertProfileRequest,
): Promise<ExpertProfileData> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return {
      headline: payload.headline,
      description: payload.description,
      education: payload.education,
      languages: payload.languages,
      professions: payload.professions.map((slug) => ({ slug, title: slug })),
    }
  }
  return httpRequest<ExpertProfileData>('/expert/me/profile', {
    method: 'PUT',
    body: payload,
  })
}

export async function getMyAvailability(): Promise<{
  rules: AvailabilityRuleItem[]
}> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { rules: [] }
  }
  return httpRequest<{ rules: AvailabilityRuleItem[] }>(
    '/expert/me/availability',
    { method: 'GET' },
  )
}

export async function replaceMyAvailability(
  rules: AvailabilityRuleItem[],
): Promise<{ rules: AvailabilityRuleItem[] }> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { rules }
  }
  return httpRequest<{ rules: AvailabilityRuleItem[] }>(
    '/expert/me/availability',
    {
      method: 'PUT',
      body: { rules },
    },
  )
}

export async function createAvailabilityException(payload: {
  start_at: string
  end_at: string
  kind: 'time_off' | 'extra_slot'
}): Promise<AvailabilityExceptionItem> {
  return httpRequest<AvailabilityExceptionItem>(
    '/expert/me/availability/exceptions',
    {
      method: 'POST',
      body: payload,
    },
  )
}

export async function deleteAvailabilityException(id: string): Promise<void> {
  return httpRequest<void>(`/expert/me/availability/exceptions/${id}`, {
    method: 'DELETE',
  })
}

export async function getMyExpertLessons(
  params: { status?: LessonStatus; cursor?: string } = {},
): Promise<CursorListResponse<LessonItem>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.cursor) query.set('cursor', params.cursor)
  const qs = query.toString()
  return httpRequest<CursorListResponse<LessonItem>>(
    `/expert/me/lessons${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  )
}

export async function cancelExpertLesson(
  lessonId: string,
  reason: string,
): Promise<LessonCancelResponse> {
  return httpRequest<LessonCancelResponse>(`/lessons/${lessonId}/cancel`, {
    method: 'POST',
    body: { reason },
  })
}

export async function getMyExpertStudents(
  cursor?: string,
): Promise<CursorListResponse<ExpertStudentItem>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest<CursorListResponse<ExpertStudentItem>>(
    `/expert/me/students${qs}`,
    { method: 'GET' },
  )
}

export async function getMyExpertStudentDetail(
  studentId: string,
): Promise<ExpertStudentDetailItem> {
  return httpRequest<ExpertStudentDetailItem>(
    `/expert/me/students/${studentId}`,
    { method: 'GET' },
  )
}

export async function getMyExpertMaterials(
  cursor?: string,
): Promise<CursorListResponse<MaterialItem>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest<CursorListResponse<MaterialItem>>(
    `/expert/me/materials${qs}`,
    { method: 'GET' },
  )
}

export async function createExpertMaterial(payload: {
  title: string
  kind: 'link'
  url: string
}): Promise<MaterialItem> {
  return httpRequest<MaterialItem>('/expert/me/materials', {
    method: 'POST',
    body: payload,
  })
}

export async function deleteExpertMaterial(materialId: string): Promise<void> {
  return httpRequest<void>(`/expert/me/materials/${materialId}`, {
    method: 'DELETE',
  })
}

export async function replaceMaterialShares(
  materialId: string,
  studentIds: string[],
): Promise<void> {
  return httpRequest<void>(`/expert/me/materials/${materialId}/shares`, {
    method: 'PUT',
    body: { student_ids: studentIds },
  })
}

export async function getMyExpertReviews(
  cursor?: string,
): Promise<CursorListResponse<ExpertReview>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest<CursorListResponse<ExpertReview>>(
    `/expert/me/reviews${qs}`,
    { method: 'GET' },
  )
}

export async function getMyEarnings(): Promise<EarningsResponse> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { currency: 'KZT', total_earned_minor: 0, lessons_count: 0 }
  }
  return httpRequest<EarningsResponse>('/expert/me/earnings', {
    method: 'GET',
  })
}

export async function getMyEarningsLessons(
  cursor?: string,
): Promise<CursorListResponse<EarningsLessonItem>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest<CursorListResponse<EarningsLessonItem>>(
    `/expert/me/earnings/lessons${qs}`,
    { method: 'GET' },
  )
}
