// ============================================================================
// ТИПЫ API И КОНТРАКТОВ ДАННЫХ (строго по server/app/schemas.py)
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
  | 'method_not_allowed'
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
  | 'internal_error'
  | 'network_error'
  | string

export interface ApiErrorFieldDetail {
  in?: string | null
  field?: string | null
  message: string
  type?: string
}

export interface ApiErrorDetails {
  fields?: ApiErrorFieldDetail[]
  missing?: string[]
  retry_after?: number
  [key: string]: unknown
}

export interface ApiErrorPayload {
  error: {
    code: ApiErrorCode
    message: string
    details?: ApiErrorDetails
  }
}

export class ApiError extends Error {
  status: number
  code: ApiErrorCode
  details?: ApiErrorDetails

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: ApiErrorDetails,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export interface RegisterConsentInput {
  type: 'terms' | 'privacy'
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
  consents: RegisterConsentInput[]
  guardian?: GuardianInput
}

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
  consents: RegisterConsentInput[]
}

export interface UserOut {
  id: string
  role: UserRole
  status: UserStatus
  display_name: string
}

export interface VerifyEmailRequest {
  email: string
  code: string
}

export interface ResendVerifyRequest {
  email: string
}

export interface LoginRequest {
  identifier: string
  password: string
}

export interface LoginResponse {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: UserOut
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

export interface StudentProfileData {
  full_name: string
  display_name: string
  education_stage: EducationStage
  grade_or_year: string
  timezone: string
  locale: Locale
}

export interface ExpertProfileData {
  headline: string
  description: string
  education: string
  languages: Locale[]
  professions: Pick<ProfessionItem, 'slug' | 'title'>[]
}

export interface UpdateExpertProfileRequest {
  headline: string
  description: string
  education: string
  languages: Locale[]
  professions: string[]
}

export interface AppConfigResponse {
  payments_mode: 'mock' | 'live'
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
  translations?: Record<string, unknown>
}

// ============================================================================
// КАТАЛОГ, ЭКСПЕРТЫ, СЛОТЫ, ОТЗЫВЫ И УРОКИ (server/app/schemas.py)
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

export interface ExpertDetail extends Omit<ExpertCard, 'next_available_at'> {
  description: string
  education: string
  next_available_at?: string | null
}

export interface ExpertSlot {
  start_at: string
  end_at: string
  is_available?: boolean
}

export interface ExpertReview {
  id?: string
  rating: number
  text: string | null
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

export interface LessonCancelResponse {
  lesson_returned: boolean
}

// ============================================================================
// ТАРИФЫ, ПОДПИСКИ, ПЛАТЕЖИ, МАТЕРИАЛЫ, ЖАЛОБЫ, ЗАПИСИ, ЭКСПЕРТ, WEBRTC
// ============================================================================

export interface Money {
  amount_minor: number
  currency: string
}

export interface PlanItem {
  id: string
  name: string
  period_days: number
  lessons_included: number
  lesson_minutes: number
  price: Money
}

export type SubscriptionStatus =
  | 'pending_payment'
  | 'active'
  | 'cancelled'
  | 'expired'

export interface SubscriptionItem {
  id: string
  status: SubscriptionStatus
  expert: { id: string; display_name: string }
  plan: { id: string; name: string }
  price: Money
  lessons_total: number
  lessons_used: number
  lessons_scheduled: number
  lessons_remaining: number
  starts_at: string | null
  ends_at: string | null
  next_lesson_at: string | null
}

export interface CheckoutRequest {
  plan_id: string
  expert_id: string
}

export interface CheckoutResponse {
  subscription_id: string
  payment_id: string
  status: SubscriptionStatus
  is_mock: boolean
  checkout_url: string
  expires_at: string
}

export type PaymentStatus =
  | 'created'
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'cancelled'

export interface PaymentItem {
  id: string
  subscription_id: string
  amount: Money
  status: PaymentStatus
  is_mock: boolean
  created_at: string
  paid_at: string | null
}

export interface MaterialItem {
  id: string
  title: string
  kind: 'file' | 'link'
  url: string | null
  mime_type: string | null
  size_bytes: number | null
  created_at: string
}

export type IssueCategory =
  | 'safety'
  | 'conduct'
  | 'quality'
  | 'payment'
  | 'refund'
  | 'technical'
  | 'other'

export type IssueStatus = 'open' | 'in_review' | 'resolved' | 'dismissed'

export interface IssueRequest {
  category: IssueCategory
  description: string
  lesson_id?: string
}

export interface IssueItem {
  id: string
  category: IssueCategory
  description: string
  lesson_id: string | null
  status: IssueStatus
  created_at: string
}

export type RecordingStatus =
  | 'recording'
  | 'finalizing'
  | 'ready'
  | 'partial'
  | 'failed'
  | 'deleted'

export interface RecordingItem {
  id: string
  lesson_id: string
  status: RecordingStatus
  duration_s: number | null
  retention_until: string | null
  created_at: string
}

export interface AvailabilityRuleItem {
  weekday: number
  start_time: string
  end_time: string
}

export interface AvailabilityExceptionItem {
  id: string
  start_at: string
  end_at: string
  kind: 'time_off' | 'extra_slot'
}

export interface ExpertStudentItem {
  id: string
  display_name: string
  education_stage: EducationStage
  grade_or_year: string
}

export interface ExpertStudentDetailItem extends ExpertStudentItem {
  subscription: SubscriptionItem | null
  lessons: LessonItem[]
}

export interface EarningsResponse {
  currency: string
  total_earned_minor: number
  lessons_count: number
}

export interface EarningsLessonItem {
  lesson_id: string
  gross: Money
  commission: Money
  expert_share: Money
}

export interface PlatformJoinResponse {
  mode: 'platform'
  signaling_url: string
  ticket: string
  expires_in: number
  role: UserRole
  ice_transport_policy: 'all' | 'relay'
  ice_servers: { urls: string | string[]; username?: string; credential?: string }[]
  credentials_expire_at: string | null
  zoom_join_url: string | null
}

export interface ZoomJoinResponse {
  mode: 'zoom'
  join_url: string
}
