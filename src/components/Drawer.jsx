import { useEffect, useRef } from 'react'
import Icon from './Icon'

// Right-hand slide-over panel for details and edit forms.
export default function Drawer({ open, onClose, title, subtitle, icon, children, footer, width = 'max-w-lg' }) {
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-slate-900/40 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={`absolute inset-y-0 right-0 flex w-full ${width} flex-col bg-white shadow-2xl outline-none transition-transform duration-200 dark:bg-slate-900 ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          {icon}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && <p className="truncate text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{open && children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">{footer}</footer>}
      </aside>
    </div>
  )
}

export function Section({ children }) {
  return <h3 className="mt-6 mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase first:mt-0">{children}</h3>
}

export function DL({ rows }) {
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
      {rows.filter(Boolean).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-slate-500">{k}</dt>
          <dd className="min-w-0 break-words text-slate-800 dark:text-slate-200">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Kpis({ items }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map(([v, label]) => (
        <div key={label} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/50">
          <p className="text-lg font-semibold tabular-nums">{v}</p>
          <p className="text-xs text-slate-500">{label}</p>
        </div>
      ))}
    </div>
  )
}

export function MiniList({ rows, empty }) {
  if (!rows.length) return <p className="text-sm text-slate-500">{empty}</p>
  return (
    <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
      {rows.map(([left, right], i) => (
        <li key={i} className="flex items-start justify-between gap-3 py-2">
          <span className="min-w-0 truncate">{left}</span>
          <span className="shrink-0 text-right text-xs text-slate-500">{right}</span>
        </li>
      ))}
    </ul>
  )
}
