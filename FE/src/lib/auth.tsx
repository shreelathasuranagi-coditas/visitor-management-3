/**
 * Who is signed in, and the route guard built on it.
 *
 * `<RequireRole>` is a usability aid: it keeps people out of destinations that
 * would only refuse them anyway. It is **not** the control. Every route this
 * guard protects is enforced again server-side on the request itself
 * (NFR-3.2), and deleting this file would change nothing about what the server
 * permits — only how gracefully the UI explains it.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { auth as authApi, setUnauthorisedHandler } from './api'
import type { CurrentUser, Role } from './types'

interface AuthState {
  user: CurrentUser | null
  /** True until the first `/api/auth/me` settles — the shell waits on it. */
  loading: boolean
  signIn: (email: string, password: string) => Promise<CurrentUser>
  signOut: () => Promise<void>
  /** True when the session ended by timing out rather than by signing out. */
  expired: boolean
  clearExpired: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    let cancelled = false
    authApi
      .me()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // A 401 from anywhere means the session is gone. Drop the user: the router
  // then lands them on sign-in, and whatever was in progress — a half-captured
  // check-in included — goes with it (auth spec §4).
  useEffect(() => {
    setUnauthorisedHandler(() => {
      setUser((current) => {
        if (current) setExpired(true)
        return null
      })
    })
    return () => setUnauthorisedHandler(null)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const me = await authApi.signIn(email, password)
    setUser(me)
    setExpired(false)
    return me
  }, [])

  const signOut = useCallback(async () => {
    try {
      await authApi.signOut()
    } finally {
      setUser(null)
      setExpired(false)
    }
  }, [])

  const clearExpired = useCallback(() => setExpired(false), [])

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, expired, clearExpired }),
    [user, loading, signIn, signOut, expired, clearExpired],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

/** Where each role lands after signing in (screen inventory §2). */
export function homeRouteFor(role: Role): string {
  return role === 'INTERVIEWER' ? '/' : '/gate'
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return null
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location }} />
  return <>{children}</>
}

export function RequireRole({
  roles,
  children,
}: {
  roles: Role[]
  children: ReactNode
}) {
  const { user, loading } = useAuth()

  if (loading) return null
  if (!user) return <Navigate to="/sign-in" replace />
  // Send them somewhere they can actually be, rather than showing a dead end.
  if (!roles.includes(user.role)) {
    return <Navigate to={homeRouteFor(user.role)} replace />
  }
  return <>{children}</>
}
