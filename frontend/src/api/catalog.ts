import { IS_MOCK_API } from './auth'
import { httpRequest } from './httpClient'
import {
  mockCreateLesson,
  mockGetExpertById,
  mockGetExpertReviews,
  mockGetExperts,
  mockGetExpertSlots,
  mockGetStudentLessons,
} from './mockCatalog'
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
): Promise<CursorListResponse<ExpertCard>> {
  if (IS_MOCK_API) return mockGetExperts(params)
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
  return httpRequest(`/experts${qs ? `?${qs}` : ''}`, { method: 'GET' })
}

export async function getExpertById(id: string): Promise<ExpertDetail> {
  if (IS_MOCK_API) return mockGetExpertById(id)
  return httpRequest(`/experts/${id}`, { method: 'GET' })
}

export async function getExpertSlots(
  id: string,
  params: { from?: string; to?: string; kind?: 'intro' | 'regular' } = {},
): Promise<ExpertSlot[]> {
  if (IS_MOCK_API) return mockGetExpertSlots(id)
  const from = params.from ? new Date(params.from) : new Date()
  const to = params.to ?? new Date(from.getTime() + 14 * 24 * 3600 * 1000).toISOString()
  const query = new URLSearchParams({ from: from.toISOString(), to })
  if (params.kind) query.set('kind', params.kind)
  const res = await httpRequest<{ items: ExpertSlot[] }>(
    `/experts/${id}/slots?${query}`,
    { method: 'GET' },
  )
  return res.items
}

export async function getExpertReviews(
  id: string,
  cursor?: string,
): Promise<CursorListResponse<ExpertReview>> {
  if (IS_MOCK_API) return mockGetExpertReviews(id)
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return httpRequest(`/experts/${id}/reviews${qs}`, { method: 'GET' })
}

export async function createStudentLesson(
  payload: CreateLessonRequest,
  idempotencyKey: string,
): Promise<LessonItem> {
  if (IS_MOCK_API) return mockCreateLesson(payload, idempotencyKey)
  return httpRequest('/student/me/lessons', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: payload,
  })
}

export async function getStudentLessons(): Promise<
  CursorListResponse<LessonItem>
> {
  if (IS_MOCK_API) return mockGetStudentLessons()
  return httpRequest('/student/me/lessons', { method: 'GET' })
}
