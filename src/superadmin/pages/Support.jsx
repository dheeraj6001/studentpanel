import { useNavigate } from 'react-router-dom'
import { support as api } from '../api'
import { useListState } from '../useListState'
import { SearchInput } from '../../components/Filters'
import ListFooter from '../../components/ListFooter'
import { Badge, PageHeader } from '../../components/Status'
import { fmtDateTime } from '../../utils/format'

// eslint-disable-next-line react-refresh/only-export-components
export const STATUS = { open: ['Open', 'info'], in_progress: ['In progress', 'warn'], resolved: ['Resolved', 'ok'], closed: ['Closed', 'slate'] }
// eslint-disable-next-line react-refresh/only-export-components
export const PRIORITY = { low: 'slate', medium: 'info', high: 'bad' }
// eslint-disable-next-line react-refresh/only-export-components
export const CATEGORY = { general: 'General', technical: 'Technical', billing: 'Billing', feature_request: 'Feature request', bug: 'Bug report' }

export default function Support() {
  const navigate = useNavigate()
  const L = useListState(api.list, { status: 'open', search: '' })
  const { filters, setFilter, list } = L
  return (
    <>
      <PageHeader title="Support tickets" subtitle="Questions and problems raised by institutes" />
      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row dark:border-slate-800">
          <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search subject or institute" />
          <select className="select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{['Institute', 'Subject', 'Category', 'Priority', 'Status', 'Updated'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {list.loading ? (
                [0, 1, 2].map((i) => <tr key={i}><td colSpan={6} className="td"><div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" /></td></tr>)
              ) : list.error ? (
                <tr><td colSpan={6} className="td text-center text-red-600">{list.error}</td></tr>
              ) : !list.rows.length ? (
                <tr><td colSpan={6} className="td py-10 text-center text-slate-500">No tickets found.</td></tr>
              ) : (
                list.rows.map((t) => (
                  <tr key={t._id} className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40" onClick={() => navigate(`/superadmin/support/${t._id}`)}>
                    <td className="td">{t.institute_name}</td>
                    <td className="td max-w-80 truncate font-medium text-slate-900 dark:text-white">{t.subject}</td>
                    <td className="td">{CATEGORY[t.category] || t.category || 'General'}</td>
                    <td className="td"><Badge tone={PRIORITY[t.priority]}><span className="capitalize">{t.priority}</span></Badge></td>
                    <td className="td"><Badge tone={(STATUS[t.status] || [])[1]}>{(STATUS[t.status] || [t.status])[0]}</Badge></td>
                    <td className="td text-slate-500">{fmtDateTime(t.updated_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ListFooter page={L.page} size={L.size} total={list.total} onPage={L.setPage} />
      </div>
    </>
  )
}
