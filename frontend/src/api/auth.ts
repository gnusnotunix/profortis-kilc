import { httpRequest, refreshAccessToken } from './httpClient'
import { clearAccessToken, setAccessToken } from './tokenStore'
import type {
  AppConfigResponse,
  CursorListResponse,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  MeResponse,
  ProfessionItem,
  RegisterExpertRequest,
  RegisterStudentRequest,
  ResendVerifyRequest,
  ResetPasswordRequest,
  UserOut,
  VerifyEmailRequest,
} from './types'

export const IS_MOCK_API =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true'

export function normalizeEmail(email: string): string | undefined {
  const cleaned = email.trim().toLowerCase()
  return cleaned || undefined
}

export function normalizePhone(phone: string): string | undefined {
  const cleaned = phone.trim().replace(/[^\d+]/g, '')
  return cleaned || undefined
}

export function calculateAgeFromDob(dob: string): number | null {
  if (!dob) return null
  const birth = new Date(dob)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const monthDiff = now.getMonth() - birth.getMonth()
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getDate() < birth.getDate())
  ) {
    age -= 1
  }
  return age
}

export async function registerStudent(
  payload: RegisterStudentRequest,
): Promise<UserOut> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockRegisterStudent(payload)
  }
  return httpRequest<UserOut>('/auth/register/student', {
    method: 'POST',
    body: payload,
  })
}

export async function registerExpert(
  payload: RegisterExpertRequest,
): Promise<UserOut> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockRegisterExpert(payload)
  }
  return httpRequest<UserOut>('/auth/register/expert', {
    method: 'POST',
    body: payload,
  })
}

export async function verifyEmail(payload: VerifyEmailRequest): Promise<void> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockVerifyEmail(payload)
  }
  await httpRequest<void>('/auth/verify', { method: 'POST', body: payload })
}

export async function resendVerificationCode(
  payload: ResendVerifyRequest,
): Promise<void> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockResendVerify(payload)
  }
  await httpRequest<void>('/auth/verify/resend', {
    method: 'POST',
    body: payload,
  })
}

export async function login(payload: LoginRequest): Promise<LoginResponse> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockLogin(payload)
  }
  const res = await httpRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: payload,
  })
  setAccessToken(res.access_token)
  return res
}

export async function refreshSession(): Promise<boolean> {
  if (import.meta.env.DEV && IS_MOCK_API) return false
  return refreshAccessToken()
}

export async function logout(): Promise<void> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockLogout()
  }
  try {
    await httpRequest<void>('/auth/logout', { method: 'POST' })
  } finally {
    clearAccessToken()
  }
}

export async function forgotPassword(
  payload: ForgotPasswordRequest,
): Promise<void> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockForgotPassword(payload)
  }
  await httpRequest<void>('/auth/password/forgot', {
    method: 'POST',
    body: payload,
  })
}

export async function resetPassword(
  payload: ResetPasswordRequest,
): Promise<void> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockResetPassword(payload)
  }
  await httpRequest<void>('/auth/password/reset', {
    method: 'POST',
    body: payload,
  })
}

export async function getMe(): Promise<MeResponse> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockGetMe()
  }
  return httpRequest<MeResponse>('/me', { method: 'GET' })
}

export async function getAppConfig(): Promise<AppConfigResponse> {
  if (import.meta.env.DEV && IS_MOCK_API) return { payments_mode: 'mock' }
  return httpRequest<AppConfigResponse>('/config', { method: 'GET' })
}

export async function getProfessions(): Promise<ProfessionItem[]> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    const m = await import('./mockAuth')
    return m.mockGetProfessions()
  }
  const res = await httpRequest<CursorListResponse<ProfessionItem>>(
    '/professions',
    { method: 'GET' },
  )
  return res.items
}
