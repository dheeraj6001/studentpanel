import Icon from './Icon'
import { initials, percent } from '../utils/format'

// Loading / error / empty states and small display pieces shared by every page.
export function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="card mx-auto flex max-w-md flex-col items-center gap-3 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
        <Icon name="alert" className="size-6" />
      </span>
      <div>
        <p className="font-semibold">Couldn't load this page</p>
        <p className="mt-1 text-sm text-slate-500">{error?.message || 'Something went wrong'}</p>
      </div>
      {onRetry && (
        <button className="btn-outline mt-1" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function Empty({ children, icon = 'inbox', action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/40">
      <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
        <Icon name={icon} className="size-6" />
      </span>
      <p className="text-sm text-slate-500">{children}</p>
      {action}
    </div>
  )
}

// tone: 'info' (default) | 'ok' | 'bad'
export function Notice({ children, tone = 'info' }) {
  const styles = {
    info: 'bg-indigo-50 text-indigo-800 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20',
    ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20',
    bad: 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20',
  }
  const icon = { info: 'info', ok: 'checkCircle', bad: 'alert' }[tone]
  return (
    <div className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm ring-1 ring-inset ${styles[tone]}`}>
      <Icon name={icon} className="mt-px size-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

const STAT_TONES = {
  indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400',
  ok: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  bad: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  slate: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
}

export function Stat({ label, value, tone = 'indigo', icon, hint }) {
  return (
    <div className="card flex items-start gap-4">
      {icon && (
        <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${STAT_TONES[tone]}`}>
          <Icon name={icon} />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  )
}

const BADGE_TONES = {
  ok: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20',
  warn: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
  bad: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20',
  info: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20',
  slate: 'bg-slate-50 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
}

export function Badge({ tone = 'slate', children }) {
  return <span className={`badge ${BADGE_TONES[tone]}`}>{children}</span>
}

export function StatusBadge({ status }) {
  const tone = status === 'submitted' ? 'ok' : status === 'in_progress' || status === 'started' ? 'warn' : 'slate'
  return (
    <Badge tone={tone}>
      <span className="size-1.5 rounded-full bg-current" />
      <span className="capitalize">{String(status || 'unknown').replace(/_/g, ' ')}</span>
    </Badge>
  )
}

// Score "x / y" with a thin progress bar coloured by percentage.
export function ScoreBar({ score, max }) {
  const pct = percent(score, max)
  const bar = pct == null ? 'bg-slate-300' : pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="flex min-w-36 items-center gap-3">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct ?? 0}%` }} />
      </div>
      <span className="text-sm font-medium text-slate-700 tabular-nums dark:text-slate-200">
        {score} <span className="text-slate-400">/ {max}</span>
      </span>
    </div>
  )
}

export function Avatar({ name, className = 'size-9 text-sm' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 font-semibold text-white ${className}`}
    >
      {initials(name)}
    </span>
  )
}
