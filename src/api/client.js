// Thin fetch wrapper around the FastAPI backend.
//
// In development the Vite proxy (vite.config.js) forwards /auth and /api to
// the backend, so API_URL stays empty and every call is same-origin. For a
// production build served from another host, set VITE_API_URL and add that
// host to the backend's CORS_ORIGINS.
export const API_URL = import.meta.env.VITE_API_URL || ''

// The FastAPI backend itself (for links to files it serves).
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

// One signed-in session at a time, whichever panel it belongs to:
// { role: 'student' | 'admin' | 'superadmin', token, user }.
const SESSION_KEY = 'session'

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY)) || null
  } catch {
    return null
  }
}

// Panels that keep their own view of the session (the admin panel's auth
// store, AuthProvider) listen here, so a change made by one is seen by all.
const sessionListeners = new Set()
export function subscribeSession(fn) {
  sessionListeners.add(fn)
  return () => sessionListeners.delete(fn)
}
const emitSession = () => sessionListeners.forEach((fn) => fn())

export function setSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage blocked (private window): the access_token cookie still works.
  }
  emitSession()
}

// Signing in or out in another tab changes this one too.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === SESSION_KEY || e.key === null) emitSession()
  })
}

export function getToken() {
  return getSession()?.token || null
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

// Called on 401/403 so the app can drop the session and show the login page.
let onUnauthorized = () => {}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

export async function request(path, { method = 'GET', body, query, raw = false } = {}) {
  let url = API_URL + path
  if (query) {
    const params = new URLSearchParams(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== ''),
    )
    if ([...params].length) url += `?${params}`
  }

  const headers = { Accept: 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    // Also send/receive the HttpOnly access_token cookie the backend sets.
    credentials: 'include',
  })

  // raw: hand back the Response (file downloads, PDF streams).
  if (raw && res.ok) return res
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    // FastAPI errors look like {"detail": "..."} or {"detail": [{msg: ...}]}.
    let message = data?.detail ?? data?.message ?? `Request failed (${res.status})`
    if (Array.isArray(message)) message = message.map((d) => d.msg).join(', ')
    if ((res.status === 401 || res.status === 403) && !path.startsWith('/auth/')) {
      onUnauthorized()
    }
    throw new ApiError(message, res.status)
  }
  return data
}
