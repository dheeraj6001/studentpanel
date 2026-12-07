import Pagination from './Pagination'

// "21–40 of 133 · Rows [20] · ‹ 1 2 3 ›" under a paginated table.
export default function ListFooter({ page, size, total, onPage, onSize, sizes = [10, 20, 50, 100] }) {
  const from = total ? (page - 1) * size + 1 : 0
  const to = Math.min(page * size, total)
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:flex-row dark:border-slate-800">
      <div className="flex items-center gap-3">
        <span>{total ? `${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}` : '0 results'}</span>
        {onSize && (
          <select className="select py-1" value={size} onChange={(e) => onSize(Number(e.target.value))} aria-label="Rows per page">
            {sizes.map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
        )}
      </div>
      <div className="-mt-6">
        <Pagination page={page} total={total} size={size} onChange={onPage} />
      </div>
    </div>
  )
}
