import { setAccessToken, clearAccessToken, getAccessToken } from './tokenStore'
import {
  ApiError,
  type ForgotPasswordRequest,
  type LoginRequest,
  type LoginResponse,
  type MeResponse,
  type ProfessionItem,
  type RegisterExpertRequest,
  type RegisterStudentRequest,
  type ResendVerifyRequest,
  type ResetPasswordRequest,
  type UserOut,
  type VerifyEmailRequest,
} from './types'

// ============================================================================
// ЛОКАЛЬНЫЙ МОК-АДАПТЕР (работает в памяти до подключения реального бэкенда)
// ============================================================================

interface MockUserRecord {
  id: string
  role: 'student' | 'expert'
  status: 'pending_verification' | 'active' | 'suspended'
  email?: string
  phone?: string
  password: string
  display_name: string
  timezone: string
  locale: 'kk' | 'ru' | 'en'
  is_minor?: boolean
}

const MOCK_PROFESSIONS: ProfessionItem[] = [
  { id: 'prof-1', slug: 'software-engineer', title: 'Разработчик ПО' },
  { id: 'prof-2', slug: 'ux-ui-designer', title: 'UX/UI-дизайнер' },
  { id: 'prof-3', slug: 'data-analyst', title: 'Аналитик данных' },
  { id: 'prof-4', slug: 'marketer', title: 'Маркетолог' },
  { id: 'prof-5', slug: 'psychologist', title: 'Психолог' },
  { id: 'prof-6', slug: 'doctor', title: 'Врач' },
]

const mockUsers: MockUserRecord[] = [
  {
    id: '01930000-0000-7000-8000-000000000001',
    role: 'student',
    status: 'active',
    email: 'student@profortis.kz',
    phone: '+77001112233',
    password: 'Student123!',
    display_name: 'Айгерим',
    timezone: 'Asia/Almaty',
    locale: 'ru',
    is_minor: false,
  },
  {
    id: '01930000-0000-7000-8000-000000000002',
    role: 'expert',
    status: 'active',
    email: 'expert@profortis.kz',
    phone: '+77004445566',
    password: 'Expert123!',
    display_name: 'Данияр С.',
    timezone: 'Asia/Almaty',
    locale: 'ru',
  },
]

let currentMockUserId: string | null = null

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms))

function normEmail(email?: string): string | undefined {
  const v = email?.trim().toLowerCase()
  return v || undefined
}

function normPhone(phone?: string): string | undefined {
  const raw = phone?.trim()
  if (!raw) return undefined
  const digits = raw.replace(/[^\d+]/g, '')
  return digits || undefined
}

function calcAge(dob: string): number | null {
  if (!dob) return null
  const birth = new Date(dob)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const m = now.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age -= 1
  }
  return age
}

function findUserByIdentifier(identifier: string): MockUserRecord | undefined {
  const email = normEmail(identifier)
  const phone = normPhone(identifier)
  return mockUsers.find(
    (u) => (email && u.email === email) || (phone && u.phone === phone),
  )
}

export async function mockRegisterStudent(
  payload: RegisterStudentRequest,
): Promise<UserOut> {
  await delay()
  const email = normEmail(payload.email)
  const phone = normPhone(payload.phone)

  if (!email && !phone) {
    throw new ApiError(400, 'validation_error', 'Укажите email или телефон', {
      fields: [{ field: 'email', message: 'Заполните email или телефон' }],
    })
  }

  const hasTerms = payload.consents.some((c) => c.type === 'terms')
  const hasPrivacy = payload.consents.some((c) => c.type === 'privacy')
  if (!hasTerms || !hasPrivacy) {
    throw new ApiError(
      422,
      'consent_required',
      'Необходимо принять политику организации',
    )
  }

  const age = calcAge(payload.date_of_birth)
  const isMinor = age !== null && age < 18
  if (isMinor) {
    if (
      !payload.guardian?.name?.trim() ||
      !payload.guardian?.phone?.trim() ||
      !payload.guardian?.email?.trim()
    ) {
      throw new ApiError(
        400,
        'validation_error',
        'Для участников младше 18 лет обязательны данные родителя или опекуна',
        {
          fields: [
            { field: 'guardian', message: 'Заполните имя, телефон и email опекуна' },
          ],
        },
      )
    }
  }

  const id = `01930000-0000-7000-8000-${String(mockUsers.length + 1).padStart(12, '0')}`
  const status = email ? 'pending_verification' : 'active'
  mockUsers.push({
    id,
    role: 'student',
    status,
    email,
    phone,
    password: payload.password,
    display_name: payload.display_name.trim(),
    timezone: payload.timezone || 'Asia/Almaty',
    locale: payload.locale || 'ru',
    is_minor: isMinor,
  })

  return {
    id,
    role: 'student',
    status,
    display_name: payload.display_name.trim(),
  }
}

export async function mockRegisterExpert(
  payload: RegisterExpertRequest,
): Promise<UserOut> {
  await delay()
  const email = normEmail(payload.email)
  const phone = normPhone(payload.phone)

  if (!email && !phone) {
    throw new ApiError(400, 'validation_error', 'Укажите email или телефон', {
      fields: [{ field: 'email', message: 'Заполните email или телефон' }],
    })
  }

  const hasTerms = payload.consents.some((c) => c.type === 'terms')
  const hasPrivacy = payload.consents.some((c) => c.type === 'privacy')
  if (!hasTerms || !hasPrivacy) {
    throw new ApiError(
      422,
      'consent_required',
      'Необходимо принять политику организации',
    )
  }

  const id = `01930000-0000-7000-8000-${String(mockUsers.length + 1).padStart(12, '0')}`
  mockUsers.push({
    id,
    role: 'expert',
    status: 'pending_verification',
    email,
    phone,
    password: payload.password,
    display_name: payload.display_name.trim(),
    timezone: payload.timezone || 'Asia/Almaty',
    locale: payload.locale || 'ru',
  })

  return {
    id,
    role: 'expert',
    status: 'pending_verification',
    display_name: payload.display_name.trim(),
  }
}

export async function mockVerifyEmail(
  payload: VerifyEmailRequest,
): Promise<void> {
  await delay()
  if (payload.code.trim() !== '123456') {
    throw new ApiError(
      400,
      'validation_error',
      'Неверный код подтверждения (в мок-режиме используйте 123456)',
      { fields: [{ field: 'code', message: 'Неверный код' }] },
    )
  }

  const user = findUserByIdentifier(payload.email)
  if (user) {
    user.status = 'active'
  }
}

export async function mockResendVerify(
  _payload: ResendVerifyRequest,
): Promise<void> {
  await delay(150)
}

export async function mockLogin(payload: LoginRequest): Promise<LoginResponse> {
  await delay()
  const user = findUserByIdentifier(payload.identifier)

  if (!user || user.password !== payload.password) {
    throw new ApiError(401, 'unauthorized', 'Неверный логин или пароль')
  }

  if (user.status === 'suspended') {
    throw new ApiError(403, 'account_suspended', 'Аккаунт заблокирован')
  }

  if (user.status === 'pending_verification') {
    throw new ApiError(
      403,
      'verification_required',
      'Подтвердите email перед входом',
    )
  }

  currentMockUserId = user.id
  const token = `mock.jwt.${user.id}`
  setAccessToken(token)

  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: 900,
    user: {
      id: user.id,
      role: user.role,
      status: user.status,
      display_name: user.display_name,
    },
  }
}

export async function mockGetMe(): Promise<MeResponse> {
  await delay(100)
  const token = getAccessToken()
  if (!token || !currentMockUserId) {
    throw new ApiError(401, 'unauthorized', 'Требуется авторизация')
  }
  const user = mockUsers.find((u) => u.id === currentMockUserId)
  if (!user) {
    throw new ApiError(401, 'unauthorized', 'Сессия не найдена')
  }
  return {
    id: user.id,
    role: user.role,
    status: user.status,
    display_name: user.display_name,
    timezone: user.timezone,
    locale: user.locale,
    is_minor: user.is_minor,
  }
}

export async function mockLogout(): Promise<void> {
  await delay(80)
  currentMockUserId = null
  clearAccessToken()
}

export async function mockForgotPassword(
  _payload: ForgotPasswordRequest,
): Promise<void> {
  await delay()
}

export async function mockResetPassword(
  payload: ResetPasswordRequest,
): Promise<void> {
  await delay()
  if (payload.token.trim() !== '123456') {
    throw new ApiError(
      400,
      'validation_error',
      'Неверный токен восстановления (в мок-режиме используйте 123456)',
      { fields: [{ field: 'token', message: 'Неверный токен' }] },
    )
  }
}

export async function mockGetProfessions(): Promise<ProfessionItem[]> {
  await delay(100)
  return MOCK_PROFESSIONS
}
