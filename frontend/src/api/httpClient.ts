import { clearAccessToken, getAccessToken, setAccessToken } from './tokenStore'
import { ApiError, type ApiErrorPayload } from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  skipAuthRefresh?: boolean
}

let refreshInFlight: Promise<boolean> | null = null

async function parseError(response: Response): Promise<ApiError> {
  try {
    const data = (await response.json()) as Partial<ApiErrorPayload>
    if (data?.error?.code) {
      return new ApiError(
        response.status,
        data.error.code,
        data.error.message || 'Ошибка запроса',
        data.error.details,
      )
    }
  } catch {
    // Игнорируем ошибку парсинга JSON, вернём общий статус
  }
  return new ApiError(
    response.status,
    'unknown_error',
    `Ошибка сервера (${response.status})`,
  )
}

export async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!res.ok) return false
      const data = (await res.json()) as { access_token?: string }
      if (!data.access_token) return false
      setAccessToken(data.access_token)
      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

export async function httpRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, skipAuthRefresh = false, headers, ...rest } = options
  const token = getAccessToken()

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string> | undefined),
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err
    }
    throw new ApiError(0, 'network_error', 'Не удалось связаться с сервером')
  }

  if (!response.ok) {
    const apiError = await parseError(response)

    if (
      response.status === 401 &&
      apiError.code === 'token_expired' &&
      !skipAuthRefresh
    ) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        return httpRequest<T>(path, { ...options, skipAuthRefresh: true })
      }
      clearAccessToken()
      window.dispatchEvent(new CustomEvent('profortis:auth-expired'))
    }

    throw apiError
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
