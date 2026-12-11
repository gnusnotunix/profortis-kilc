import { IS_MOCK_API } from './auth'
import { httpRequest } from './httpClient'
import type {
  CreateLessonRequest,
  CursorListResponse,
  ExpertCard,
  ExpertDetail,
  ExpertReview,
  ExpertSlot,
  ExpertsQueryParams,
  LessonItem,
} from './types'

export async function getExperts(
  params: ExpertsQueryParams = {},
  signal?: AbortSignal,
): Promise<CursorListResponse<ExpertCard>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockGetExperts(params)
  }
  const query = new URLSearchParams()
  if (params.profession) query.set('profession', params.profession)
  if (params.language) query.set('language', params.language)
  if (params.min_years) query.set('min_years', String(params.min_years))
  if (params.min_rating) query.set('min_rating', String(params.min_rating))
  if (params.q) query.set('q', params.q)
  if (params.available_from) query.set('available_from', params.available_from)
  if (params.available_to) query.set('available_to', params.available_to)
  if (params.sort) query.set('sort', params.sort)
  if (params.cursor) query.set('cursor', params.cursor)
  if (params.limit) query.set('limit', String(params.limit))
  const qs = query.toString()
  return httpRequest(`/experts${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    signal,
  })
}

export async function getExpertById(id: string): Promise<ExpertDetail> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockGetExpertById(id)
  }
  return httpRequest(`/experts/${id}`, { method: 'GET' })
}

export async function getExpertSlots(
  id: string,
  params: { from?: string; to?: string; kind?: 'intro' | 'regular' } = {},
): Promise<ExpertSlot[]> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockGetExpertSlots(id)
  }
  const now = new Date()
  const defaultFrom = now.toISOString()
  const defaultTo = new Date(
    now.getTime() + 13 * 86400_000 + 23 * 3600_000,
  ).toISOString()

  const query = new URLSearchParams()
  query.set('from', params.from || defaultFrom)
  query.set('to', params.to || defaultTo)
  query.set('kind', params.kind || 'intro')
  const res = await httpRequest<CursorListResponse<ExpertSlot>>(
    `/experts/${id}/slots?${query.toString()}`,
    { method: 'GET' },
  )
  return res.items
}

export async function getExpertReviews(
  id: string,
  cursor?: string,
): Promise<CursorListResponse<ExpertReview>> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockGetExpertReviews(id)
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest(`/experts/${id}/reviews${qs}`, { method: 'GET' })
}

export async function createStudentLesson(
  payload: CreateLessonRequest,
  idempotencyKey: string,
): Promise<LessonItem> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockCreateLesson(payload, idempotencyKey)
  }
  return httpRequest('/student/me/lessons', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: payload,
  })
}

export async function getStudentLessons(): Promise<
  CursorListResponse<LessonItem>
> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockCatalog')
    return m.mockGetStudentLessons()
  }
  return httpRequest('/student/me/lessons', { method: 'GET' })
}
