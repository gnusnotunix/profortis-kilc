import { IS_MOCK_API } from './auth'
import { httpRequest } from './httpClient'
import type {
  CursorListResponse,
  StudentProfileData,
  SubscriptionItem,
} from './types'

export async function getStudentProfile(): Promise<StudentProfileData> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return {
      full_name: 'Айгерим Серикова',
      display_name: 'Айгерим',
      education_stage: 'school',
      grade_or_year: '10 класс',
      timezone: 'Asia/Almaty',
      locale: 'ru',
    }
  }
  return httpRequest<StudentProfileData>('/student/me/profile', {
    method: 'GET',
  })
}

export async function updateStudentProfile(
  payload: StudentProfileData,
): Promise<StudentProfileData> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return payload
  }
  return httpRequest<StudentProfileData>('/student/me/profile', {
    method: 'PUT',
    body: payload,
  })
}

export async function getStudentSubscriptions(): Promise<
  CursorListResponse<SubscriptionItem>
> {
  if (import.meta.env.DEV && IS_MOCK_API) {
    return { items: [], next_cursor: null }
  }
  return httpRequest<CursorListResponse<SubscriptionItem>>(
    '/student/me/subscriptions',
    { method: 'GET' },
  )
}
