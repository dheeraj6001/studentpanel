// Multi-vendor support: each vendor has a short code that maps to its own API (public/vendors.json).
// The chosen vendor is remembered in localStorage; with none chosen the build's default API is used.
const KEY = 'vendor'

export function getVendor() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}

export function setVendor(v) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage blocked */
  }
}

/** Looks a short code up in vendors.json; resolves {code, name, apiUrl} or throws. */
export async function resolveVendor(code) {
  const clean = String(code || '').trim().toUpperCase()
  if (!clean) throw new Error('Enter your institute code.')
  let list
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}vendors.json`, { cache: 'no-store' })
    list = await res.json()
  } catch {
    throw new Error('Could not load the institute list.')
  }
  const entry = Object.entries(list).find(([k]) => !k.startsWith('_') && k.toUpperCase() === clean)?.[1]
  if (!entry?.apiUrl) throw new Error('Unknown institute code.')
  return { code: clean, name: entry.name || clean, apiUrl: String(entry.apiUrl).replace(/\/+$/, '') }
}
