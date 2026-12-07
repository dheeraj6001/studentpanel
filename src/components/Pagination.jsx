import Icon from './Icon'

// Page buttons with ellipses: 1 … 4 5 6 … 20
export default function Pagination({ page, total, size, onChange }) {
  const pages = Math.max(1, Math.ceil((total || 0) / size))
  if (pages <= 1) return null
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  const btn = 'grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-medium transition'
  return (
    <nav className="mt-6 flex items-center justify-center gap-1" aria-label="Pagination">
      <button className={`${btn} text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <Icon name="chevronLeft" className="size-4" />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
          <button
            className={`${btn} ${n === page ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
            aria-current={n === page ? 'page' : undefined}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        </span>
      ))}
      <button className={`${btn} text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800`} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <Icon name="chevronRight" className="size-4" />
      </button>
    </nav>
  )
}
