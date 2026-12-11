import { httpRequest } from './httpClient'
import type {
  CheckoutRequest,
  CheckoutResponse,
  CursorListResponse,
  EducationStage,
  IssueItem,
  IssueRequest,
  LessonCancelResponse,
  LessonItem,
  Locale,
  MaterialItem,
  PaymentItem,
  PlanItem,
  PlatformJoinResponse,
  RecordingItem,
  SubscriptionItem,
  ZoomJoinResponse,
} from './types'

// ============================================================================
// API СТУДЕНТА И УРОКОВ (server/app/routers/students.py, bookings.py, lessons.py)
// ============================================================================

export function getPlans(): Promise<CursorListResponse<PlanItem>> {
  return httpRequest('/plans', { method: 'GET' })
}

export function getMySubscriptions(): Promise<
  CursorListResponse<SubscriptionItem>
> {
  return httpRequest('/student/me/subscriptions', { method: 'GET' })
}

export function getMySubscription(id: string): Promise<SubscriptionItem> {
  return httpRequest(`/student/me/subscriptions/${id}`, { method: 'GET' })
}

export function checkoutPlan(
  payload: CheckoutRequest,
  idempotencyKey: string,
): Promise<CheckoutResponse> {
  return httpRequest('/student/me/checkout', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: payload,
  })
}

export function resolveMockPayment(
  paymentId: string,
  outcome: 'succeeded' | 'failed' | 'cancelled',
): Promise<PaymentItem> {
  return httpRequest(`/mock-payments/${paymentId}/resolve`, {
    method: 'POST',
    body: { outcome },
  })
}

export function getMyPayments(): Promise<CursorListResponse<PaymentItem>> {
  return httpRequest('/student/me/payments', { method: 'GET' })
}

export function getMyMaterials(): Promise<CursorListResponse<MaterialItem>> {
  return httpRequest('/student/me/materials', { method: 'GET' })
}

export function getMyRecordings(): Promise<CursorListResponse<RecordingItem>> {
  return httpRequest('/student/me/recordings', { method: 'GET' })
}

export function deleteRecording(recordingId: string): Promise<void> {
  return httpRequest(`/recordings/${recordingId}`, { method: 'DELETE' })
}

export function updateMyStudentProfile(payload: {
  full_name: string
  display_name: string
  education_stage: EducationStage
  grade_or_year: number
  timezone: string
  locale: Locale
}): Promise<void> {
  return httpRequest('/student/me/profile', { method: 'PUT', body: payload })
}

export function cancelLesson(
  lessonId: string,
  reason: string,
): Promise<LessonCancelResponse> {
  return httpRequest(`/lessons/${lessonId}/cancel`, {
    method: 'POST',
    body: { reason },
  })
}

export function rescheduleLesson(
  lessonId: string,
  newStartAt: string,
): Promise<LessonItem> {
  return httpRequest(`/lessons/${lessonId}/reschedule`, {
    method: 'POST',
    body: { new_start_at: newStartAt },
  })
}

export function joinLesson(
  lessonId: string,
): Promise<PlatformJoinResponse | ZoomJoinResponse> {
  return httpRequest(`/lessons/${lessonId}/join`, { method: 'POST' })
}

export function submitReview(payload: {
  lesson_id: string
  rating: number
  text?: string
}): Promise<void> {
  return httpRequest('/student/me/reviews', { method: 'POST', body: payload })
}

export function createIssue(payload: IssueRequest): Promise<IssueItem> {
  return httpRequest('/me/issues', { method: 'POST', body: payload })
}

export function getMyIssues(): Promise<CursorListResponse<IssueItem>> {
  return httpRequest('/me/issues', { method: 'GET' })
}
