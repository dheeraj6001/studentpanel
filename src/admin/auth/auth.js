// Admin sign-in against the backend (backend/app/controllers/auth/authController.py):
//   POST /auth/admin-login  {email, password}  →  {status, token, user}
// The token is a JWT with role "admin" (institute owner, or a staff login with `staff_id` + `permissions`).
import { useSyncExternalStore } from 'react'

import { subscribeSession } from '../../api/client'
import { getToken, request, setToken } from '../api/client'

/** Reads a JWT's claims without verifying it (the backend verifies it on every call). */
function claimsOf(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
    const json = decodeURIComponent(
      bin
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    )
    return JSON.parse(json)
  } catch {
    return {}
  }
}

const listeners = new Set()
const notify = () => listeners.forEach((l) => l())
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const FEATURES_KEY = 'auth_features'
/** Enabled feature ids sent by the backend at login, or null = no restriction. */
function storedFeatures() {
  try {
    const f = JSON.parse(localStorage.getItem(FEATURES_KEY))
    return Array.isArray(f) ? f : null
  } catch {
    return null
  }
}

let cachedToken
let cachedUser = null

/** The signed-in admin, or null when there is no valid, unexpired admin token. */
export function currentUser() {
  const token = getToken()
  if (token === cachedToken) return cachedUser
  cachedToken = token
  cachedUser = null
  if (token) {
    const c = claimsOf(token)
    const valid = c.role === 'admin' && (typeof c.exp !== 'number' || c.exp * 1000 > Date.now())
    if (valid) {
      cachedUser = {
        id: c.id,
        name: c.name || '',
        email: c.email || '',
        isStaff: !!c.staff_id,
        permissions: Array.isArray(c.permissions) ? c.permissions : [],
        features: Array.isArray(c.features) ? c.features : storedFeatures(),
        expiresAt: typeof c.exp === 'number' ? c.exp * 1000 : null,
      }
    }
  }
  return cachedUser
}

export async function login(email, password) {
  const res = await request('/auth/admin-login', { method: 'POST', body: { email, password } })
  if (!res || !res.token) throw new Error('Login failed')
  // Backend may send the vendor's enabled features as `features` / `modules` (top level or on `user`).
  const list = res.features ?? res.modules ?? res.user?.features ?? res.user?.modules
  try {
    if (Array.isArray(list)) localStorage.setItem(FEATURES_KEY, JSON.stringify(list.map((f) => String(f).toLowerCase())))
    else localStorage.removeItem(FEATURES_KEY)
  } catch {
    /* storage blocked */
  }
  cachedToken = undefined // force currentUser() to rebuild with the new features
  setToken(res.token, res.user || { email }) // notifies via the shared session
  return currentUser()
}

export function logout() {
  request('/auth/logout', { method: 'POST' }).catch(() => {}) // clears the backend's cookie too
  try {
    localStorage.removeItem(FEATURES_KEY)
    localStorage.removeItem('return_session') // superadmin's "open admin as" way back (auth/AuthContext.jsx)
  } catch {
    /* ignore */
  }
  cachedToken = undefined
  setToken(null) // notifies via the shared session
}

/** React hook: re-renders on login / logout. */
export function useSession() {
  return useSyncExternalStore(subscribe, currentUser)
}

// The token lives in the app-wide session: re-render whenever it changes
// (sign-in here, another panel, "open admin as" from superadmin, another tab).
subscribeSession(notify)
