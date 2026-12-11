import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { getMe, IS_MOCK_API, logout as apiLogout } from '../api/auth'
import { refreshSession } from '../api/httpClient'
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
    if (IS_MOCK_API) {
      setIsLoading(false)
    } else if (getAccessToken()) {
      void refreshMe()
    } else {
      void refreshSession().then((ok) =>
        ok ? refreshMe() : setIsLoading(false),
      )
    }

    const handleExpired = () => {
      setUser(null)
    }
    window.addEventListener('profortis:auth-expired', handleExpired)
    return () => {
      window.removeEventListener('profortis:auth-expired', handleExpired)
    }
  }, [refreshMe])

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
