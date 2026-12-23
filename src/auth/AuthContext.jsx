import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getSession, request, setSession, setUnauthorizedHandler, subscribeSession } from '../api/client'

// How each panel signs in. Every endpoint answers { token, user }.
const LOGIN = {
  student: (c) => request('/auth/student-login', { method: 'POST', body: { username: c.username, password: c.password } }),
  admin: (c) => request('/auth/admin-login', { method: 'POST', body: { email: c.email, password: c.password } }),
  superadmin: (c) => request('/auth/superlogin', { method: 'POST', body: { email: c.email, password: c.password } }),
}

const AuthContext = createContext(null)
const RETURN_KEY = 'return_session'

export function AuthProvider({ children }) {
  const [session, setState] = useState(getSession)

  const clearSession = useCallback(() => {
    setSession(null)
    try {
      localStorage.removeItem(RETURN_KEY)
    } catch {
      // ignore
    }
    setState(null)
  }, [])

  // Any 401/403 from the API (expired token, disabled account) signs out.
  useEffect(() => {
    setUnauthorizedHandler(clearSession)
  }, [clearSession])

  // The admin panel signs in and out through its own store (admin/auth/auth.js),
  // and other tabs can too: follow the stored session.
  useEffect(
    () =>
      subscribeSession(() => {
        const stored = getSession()
        setState((cur) => (JSON.stringify(cur) === JSON.stringify(stored) ? cur : stored))
      }),
    [],
  )

  const login = useCallback(async (role, credentials) => {
    const res = await LOGIN[role](credentials)
    const next = { role, token: res.token, user: res.user || {} }
    setSession(next)
    setState(next)
    return next
  }, [])

  // Replace the token in place (eg. after a profile change re-issues it).
  const updateToken = useCallback((token, user) => {
    setState((cur) => {
      const next = { ...cur, token, user: user ? { ...cur.user, ...user } : cur.user }
      setSession(next)
      return next
    })
  }, [])

  // Superadmin "open admin panel": sign in as an institute while keeping the
  // superadmin session aside so the admin panel can offer a way back.
  const openAs = useCallback((role, token, user = {}) => {
    try {
      localStorage.setItem(RETURN_KEY, JSON.stringify(getSession()))
    } catch {
      // without storage there is simply no way back; a fresh login works
    }
    const next = { role, token, user }
    setSession(next)
    setState(next)
  }, [])

  const returnSession = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(RETURN_KEY)) || null
    } catch {
      return null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session])

  const switchBack = useCallback(() => {
    if (!returnSession) return null
    try {
      localStorage.removeItem(RETURN_KEY)
    } catch {
      // ignore
    }
    setSession(returnSession)
    setState(returnSession)
    // Makes the backend's access_token cookie the superadmin's again.
    request('/api/superadmin/institutes/return-session', { method: 'POST' }).catch(() => {})
    return returnSession
  }, [returnSession])

  const logout = useCallback(async () => {
    try {
      await request('/auth/logout', { method: 'POST' })
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      role: session?.role || null,
      login,
      logout,
      updateToken,
      openAs,
      returnSession,
      switchBack,
    }),
    [session, login, logout, updateToken, openAs, returnSession, switchBack],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
