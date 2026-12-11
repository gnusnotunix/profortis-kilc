import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  getMe,
  IS_MOCK_API,
  logout as apiLogout,
  refreshSession,
} from '../api/auth'
import { getAccessToken } from '../api/tokenStore'
import type { MeResponse } from '../api/types'

interface AuthContextValue {
  user: MeResponse | null
  isLoading: boolean
  setAuthenticatedUser: (user: MeResponse) => void
  refreshMe: () => Promise<MeResponse | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(!IS_MOCK_API)

  const refreshMe = useCallback(async () => {
    try {
      const me = await getMe()
      setUser(me)
      return me
    } catch {
      setUser(null)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function bootstrapSession() {
      if (IS_MOCK_API) {
        if (!cancelled) setIsLoading(false)
        return
      }
      try {
        if (!getAccessToken()) {
          const ok = await refreshSession()
          if (!ok) {
            if (!cancelled) {
              setUser(null)
              setIsLoading(false)
            }
            return
          }
        }
        const me = await getMe()
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void bootstrapSession()

    const handleExpired = () => {
      setUser(null)
    }
    window.addEventListener('profortis:auth-expired', handleExpired)
    return () => {
      cancelled = true
      window.removeEventListener('profortis:auth-expired', handleExpired)
    }
  }, [])

  const logout = useCallback(async () => {
    await apiLogout()
    setUser(null)
  }, [])

  return (
    <AuthContext
      value={{
        user,
        isLoading,
        setAuthenticatedUser: setUser,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
