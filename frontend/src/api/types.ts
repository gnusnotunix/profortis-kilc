// ============================================================================
// ТИПЫ API И КОНТРАКТОВ ДАННЫХ (строго по API-SCHEMAS.md)
// ============================================================================

export type UserRole = 'student' | 'expert'
export type UserStatus =
  | 'pending_verification'
  | 'active'
  | 'suspended'
  | 'deleted'
export type Locale = 'kk' | 'ru' | 'en'
export type EducationStage = 'school' | 'college' | 'university'
export type ConsentType = 'terms' | 'privacy' | 'recording'
export type ConsentGrantedBy = 'self' | 'guardian'
export type TwoFactorChannel = 'email' | 'phone'

export type ApiErrorCode =
  | 'validation_error'
  | 'unauthorized'
  | 'token_expired'
  | 'forbidden'
  | 'account_suspended'
  | 'verification_required'
  | 'not_found'
  | 'slot_unavailable'
  | 'no_lessons_left'
  | 'subscription_inactive'
  | 'already_subscribed'
  | 'already_booked_intro'
  | 'duplicate_request'
  | 'legal_hold'
  | 'outside_booking_window'
  | 'outside_join_window'
  | 'consent_required'
  | 'rate_limited'
  | 'network_error'
  | string

export interface ApiErrorPayload {
  error: {
    code: ApiErrorCode
    message: string
    details?: Record<string, string | string[]>
  }
}

export class ApiError extends Error {
  status: number
  code: ApiErrorCode
  details?: Record<string, string | string[]>

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: Record<string, string | string[]>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface ConsentInput {
  type: ConsentType
  granted_by: ConsentGrantedBy
  text_version: string
}

export interface GuardianInput {
  name: string
  phone: string
  email: string
}

export interface RegisterStudentRequest {
  full_name: string
  display_name: string
  email?: string
  phone?: string
  password: string
  date_of_birth: string
  education_stage: EducationStage
  grade_or_year: string
  timezone: string
  locale: Locale
  consents: ConsentInput[]
  guardian?: GuardianInput
}

// provisional: в API-SCHEMAS.md v1 публичной регистрации экспертов нет, эндпоинт может измениться
export interface RegisterExpertRequest {
  full_name: string
  display_name: string
  email?: string
  phone?: string
  password: string
  headline: string
  description: string
  education: string
  years_experience: number
  languages: Locale[]
  profession_ids: string[]
  photo_url?: string
  timezone: string
  locale: Locale
  consents: ConsentInput[]
}

export interface VerifyEmailRequest {
  email?: string
  phone?: string
  code: string
}

export interface ResendVerifyRequest {
  email?: string
  phone?: string
}

export interface LoginRequest {
  identifier: string
  password: string
}

export interface LoginResponse {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: {
    id: string
    role: UserRole
    status: UserStatus
    display_name: string
  }
}

export interface MeResponse {
  id: string
  role: UserRole
  status: UserStatus
  display_name: string
  timezone: string
  locale: Locale
  is_minor?: boolean
}

export interface ForgotPasswordRequest {
  identifier: string
}

export interface ResetPasswordRequest {
  identifier: string
  code: string
  new_password: string
}

export interface ProfessionItem {
  id: string
  slug: string
  title: string
}

// ============================================================================
// КАТАЛОГ, ЭКСПЕРТЫ, СЛОТЫ, ОТЗЫВЫ И УРОКИ (разделы 4.2, 4.3, 4.6)
// ============================================================================

export interface CursorListResponse<T> {
  items: T[]
  next_cursor: string | null
}

export type ExpertSort = 'rating' | 'experience' | 'soonest'

export interface ExpertsQueryParams {
  profession?: string
  language?: Locale
  min_years?: number
  min_rating?: number
  q?: string
  available_from?: string
  available_to?: string
  sort?: ExpertSort
  cursor?: string
  limit?: number
}

export interface ExpertCard {
  id: string
  display_name: string
  photo_url: string | null
  headline: string
  professions: Pick<ProfessionItem, 'slug' | 'title'>[]
  years_experience: number
  languages: Locale[]
  rating_avg: number
  rating_count: number
  next_available_at: string | null
}

export interface ExpertDetail extends ExpertCard {
  description: string
  education: string
}

export interface ExpertSlot {
  start_at: string
  end_at: string
  is_available: boolean
}

export interface ExpertReview {
  id: string
  rating: number
  text?: string
  created_at: string
  student_label: string
}

export type LessonKind = 'intro' | 'regular'
export type LessonStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'failed_technical'
  | 'cancelled_by_student'
  | 'cancelled_by_expert'
  | 'no_show_student'
  | 'no_show_expert'

export interface CreateLessonRequest {
  expert_id: string
  start_at: string
  kind: LessonKind
  subscription_id?: string
}

export interface LessonItem {
  id: string
  kind: LessonKind
  status: LessonStatus
  start_at: string
  end_at: string
  expert: {
    id: string
    display_name: string
  }
  student: {
    display_name: string
  }
  video_mode: 'platform' | 'zoom'
  can_join: boolean
  join_opens_at: string
  cancel_policy: {
    free_cancel_until: string
    would_forfeit_lesson_now: boolean
  }
}
