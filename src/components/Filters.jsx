import { useEffect, useState } from 'react'
import Icon from './Icon'

// Search box that reports its value after the user pauses typing.
export function SearchInput({ value, onChange, placeholder = 'Search', delay = 300, className = 'sm:w-72' }) {
  const [text, setText] = useState(value)
  useEffect(() => {
    if (text === value) return
    const t = setTimeout(() => onChange(text), delay)
    return () => clearTimeout(t)
  }, [text, value, onChange, delay])
  return (
    <div className={`relative ${className}`}>
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-slate-400" />
      <input type="search" className="input pl-10" placeholder={placeholder} aria-label={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  )
}

// Removable chips for the filters in effect: [{ key, label, onClear }]
export function ActiveFilters({ items }) {
  const on = items.filter(Boolean)
  if (!on.length) return null
  return (
    <div className="mb-3 flex flex-wrap gap-1.5">
      {on.map((f) => (
        <span key={f.key} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-0.5 pr-1 pl-2.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
          {f.label}
          <button className="rounded-full p-0.5 hover:bg-indigo-100 dark:hover:bg-indigo-500/20" onClick={f.onClear} aria-label={`Clear ${f.label}`}>
            <Icon name="close" className="size-3" />
          </button>
        </span>
      ))}
    </div>
  )
}

// Clickable stat card that doubles as a quick filter.
export function StatButton({ icon, tone = 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400', value, label, active, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      aria-pressed={onClick ? !!active : undefined}
      className={`card flex items-center gap-3 p-4 text-left transition ${onClick ? 'hover:border-indigo-200 dark:hover:border-indigo-500/30' : ''} ${active ? 'border-indigo-400 ring-2 ring-indigo-500/20' : ''}`}
    >
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon name={icon} />
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{value ?? '–'}</span>
        <span className="block truncate text-xs text-slate-500">{label}</span>
      </span>
    </Tag>
  )
}
