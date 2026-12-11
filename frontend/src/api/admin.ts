import { ApiError, type ApiErrorPayload, type EducationStage, type LessonItem, type LessonKind, type LessonStatus, type Locale, type PlanItem, type SubscriptionItem, type UserRole, type UserStatus } from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

async function adminRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'network_error', 'Не удалось связаться с сервером')
  }

  if (!response.ok) {
    try {
      const data = (await response.json()) as Partial<ApiErrorPayload>
      if (data?.error?.code) {
        throw new ApiError(
          response.status,
          data.error.code,
          data.error.message || 'Ошибка запроса',
          data.error.details,
        )
      }
    } catch (err) {
      if (err instanceof ApiError) throw err
    }
    throw new ApiError(
      response.status,
      'unknown_error',
      `Ошибка сервера (${response.status})`,
    )
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export interface AdminOverview {
  total_users: number
  students_count: number
  experts_count: number
  pending_experts_count: number
  active_subscriptions_count: number
  lessons_count: number
  live_lessons_count: number
  plans: PlanItem[]
}

export interface AdminUserItem {
  id: string
  role: UserRole
  status: UserStatus
  email: string | null
  phone: string | null
  timezone: string
  locale: Locale
  created_at: string
  display_name: string
  full_name: string
  education_stage: EducationStage | null
  grade_or_year: string | null
  expert_status: 'pending' | 'approved' | 'suspended' | null
  headline: string | null
  description: string | null
  education: string | null
  years_experience: number | null
  rating_avg: number | null
  rating_count: number | null
}

export interface AdminUserUpdatePayload {
  status?: UserStatus
  timezone?: string
  locale?: Locale
  display_name?: string
  full_name?: string
  education_stage?: EducationStage
  grade_or_year?: string
  expert_status?: 'pending' | 'approved' | 'suspended'
  headline?: string
  description?: string
  education?: string
  years_experience?: number
  new_password?: string
}

export interface AdminSubscriptionItem extends SubscriptionItem {
  student_id: string
  student_display_name: string
}

export interface AdminLessonItem extends LessonItem {
  student_id: string
  subscription_id: string | null
}

export function adminLogin(
  username: string,
  password: string,
): Promise<{ username: 'admin'; authenticated: boolean }> {
  return adminRequest('/admin/login', {
    method: 'POST',
    body: { username, password },
  })
}

export function adminLogout(): Promise<void> {
  return adminRequest('/admin/logout', { method: 'POST' })
}

export function getAdminMe(): Promise<{
  username: 'admin'
  authenticated: boolean
}> {
  return adminRequest('/admin/me')
}

export function getAdminOverview(): Promise<AdminOverview> {
  return adminRequest('/admin/overview')
}

export function getAdminUsers(params?: {
  q?: string
  role?: UserRole | ''
  status?: UserStatus | ''
}): Promise<AdminUserItem[]> {
  const qs = new URLSearchParams()
  if (params?.q?.trim()) qs.set('q', params.q.trim())
  if (params?.role) qs.set('role', params.role)
  if (params?.status) qs.set('status', params.status)
  const query = qs.toString()
  return adminRequest(`/admin/users${query ? `?${query}` : ''}`)
}

export function updateAdminUser(
  userId: string,
  payload: AdminUserUpdatePayload,
): Promise<AdminUserItem> {
  return adminRequest(`/admin/users/${userId}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function deleteAdminUser(userId: string): Promise<void> {
  return adminRequest(`/admin/users/${userId}`, { method: 'DELETE' })
}

export function getAdminSubscriptions(): Promise<AdminSubscriptionItem[]> {
  return adminRequest('/admin/subscriptions')
}

export function createAdminSubscription(payload: {
  student_id: string
  expert_id: string
  plan_id: string
  period_days?: number
  lessons_total?: number
}): Promise<AdminSubscriptionItem> {
  return adminRequest('/admin/subscriptions', {
    method: 'POST',
    body: payload,
  })
}

export function cancelAdminSubscription(subscriptionId: string): Promise<void> {
  return adminRequest(`/admin/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
  })
}

export function getAdminLessons(
  status?: LessonStatus | '',
): Promise<AdminLessonItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : ''
  return adminRequest(`/admin/lessons${qs}`)
}

export function createAdminLesson(payload: {
  student_id: string
  expert_id: string
  start_now: boolean
  start_at?: string
  duration_minutes: number
  kind: LessonKind
  video_mode?: 'platform' | 'zoom'
  zoom_join_url?: string
}): Promise<AdminLessonItem> {
  return adminRequest('/admin/lessons', {
    method: 'POST',
    body: payload,
  })
}

export function updateAdminLesson(
  lessonId: string,
  payload: {
    status?: LessonStatus
    start_now?: boolean
    start_at?: string
    duration_minutes?: number
  },
): Promise<AdminLessonItem> {
  return adminRequest(`/admin/lessons/${lessonId}`, {
    method: 'PATCH',
    body: payload,
  })
}

export function deleteAdminLesson(lessonId: string): Promise<void> {
  return adminRequest(`/admin/lessons/${lessonId}`, { method: 'DELETE' })
}
