export function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

// Score as a 0–100 percentage, or null when there's no max to compare against.
export function percent(score, max) {
  if (!max) return null
  return Math.max(0, Math.min(100, (score / max) * 100))
}

export function initials(name) {
  const parts = String(name || '').trim().split(/[\s@.]+/).filter(Boolean)
  return (parts[0]?.[0] || '?').toUpperCase() + (parts[1]?.[0] || '').toUpperCase()
}

export const fmtNum = (n) => Number(n || 0).toLocaleString()

export const fmtMoney = (n) => Number(n || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const plural = (n, word) => `${fmtNum(n)} ${word}${n === 1 ? '' : 's'}`

// Accepts epoch seconds, ISO strings (naive ones are UTC) or Date objects.
export function toDate(v) {
  if (v == null || v === '') return null
  if (v instanceof Date) return v
  if (typeof v === 'number') return new Date(v * 1000)
  const s = /[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v}Z`
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

export function fmtDay(v) {
  const d = toDate(v)
  return d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

export function fmtDateTime(v) {
  const d = toDate(v)
  return d ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
}

export function ago(v) {
  const d = toDate(v)
  if (!d) return ''
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.round(m / 60)} h ago`
  const days = Math.round(m / 1440)
  return days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : fmtDay(d)
}

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444']
export const colorFor = (s) => COLORS[[...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length]

export const compact = (n) =>
  Number(n || 0).toLocaleString('en-IN', { notation: Math.abs(n) >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 })

export const shortDay = (ts) =>
  ts ? new Date(ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
