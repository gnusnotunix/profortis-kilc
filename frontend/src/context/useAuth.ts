import { createContext, use } from 'react'
import type { MeResponse } from '../api/types'

export interface AuthContextValue {
  user: MeResponse | null
  isLoading: boolean
  setAuthenticatedUser: (user: MeResponse) => void
  refreshMe: () => Promise<MeResponse | null>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
