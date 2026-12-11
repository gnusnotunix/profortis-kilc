import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import {
  getMe,
  IS_MOCK_API,
  logout as apiLogout,
  refreshSession,
} from '../api/auth'
import { getAccessToken } from '../api/tokenStore'
import type { MeResponse } from '../api/types'
import { AuthContext } from './useAuth'

function isProtectedPath(pathname: string): boolean {
  return (
    pathname === '/student' ||
    pathname.startsWith('/student/') ||
    pathname === '/expert' ||
    pathname.startsWith('/expert/') ||
    pathname.startsWith('/lesson/')
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [user, setUser] = useState<MeResponse | null>(null)
  const [hasCheckedSession, setHasCheckedSession] = useState(false)

  const needsBootstrap =
    isProtectedPath(location.pathname) &&
    !IS_MOCK_API &&
    !user &&
    !hasCheckedSession

  const setAuthenticatedUser = useCallback((nextUser: MeResponse) => {
    setUser(nextUser)
    setHasCheckedSession(true)
  }, [])

  const refreshMe = useCallback(async () => {
    try {
      const me = await getMe()
      setUser(me)
      return me
    } catch {
      setUser(null)
      return null
    } finally {
      setHasCheckedSession(true)
    }
  }, [])

  useEffect(() => {
    const handleExpired = () => {
      setUser(null)
      setHasCheckedSession(true)
    }
    window.addEventListener('profortis:auth-expired', handleExpired)
    return () => {
      window.removeEventListener('profortis:auth-expired', handleExpired)
    }
  }, [])

  useEffect(() => {
    if (!needsBootstrap) return
    let cancelled = false

    async function bootstrapSession() {
      try {
        if (!getAccessToken()) {
          const ok = await refreshSession()
          if (!ok) {
            if (!cancelled) setUser(null)
            return
          }
        }
        const me = await getMe()
        if (!cancelled) setUser(me)
      } catch {
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setHasCheckedSession(true)
      }
    }

    void bootstrapSession()
    return () => {
      cancelled = true
    }
  }, [needsBootstrap])

  const logout = useCallback(async () => {
    await apiLogout()
    setUser(null)
    setHasCheckedSession(true)
  }, [])

  return (
    <AuthContext
      value={{
        user,
        isLoading: needsBootstrap,
        setAuthenticatedUser,
        refreshMe,
        logout,
      }}
    >
      {children}
    </AuthContext>
  )
}
