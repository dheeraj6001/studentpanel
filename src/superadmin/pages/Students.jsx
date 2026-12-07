import { useEffect, useState } from 'react'
import { useApi } from '../../api/useApi'
import { students as api } from '../api'
import { useListState } from '../useListState'
import Drawer, { DL, Kpis, MiniList, Section } from '../../components/Drawer'
import { ActiveFilters, SearchInput, StatButton } from '../../components/Filters'
import Icon from '../../components/Icon'
import ListFooter from '../../components/ListFooter'
import { Badge, Notice, PageHeader } from '../../components/Status'
import { colorFor, fmtDay, fmtNum, plural } from '../../utils/format'

const fullName = (s) => [s.firstname, s.lastname].filter(Boolean).join(' ') || s.email || 'Unnamed student'
const initials = (n) => (String(n).trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('') || '?').toUpperCase()

function Avatar({ s, size = 'size-9' }) {
  const n = fullName(s)
  return <span className={`grid ${size} shrink-0 place-items-center rounded-full text-xs font-semibold text-white`} style={{ background: colorFor(n) }}>{initials(n)}</span>
}

function StudentDetail({ id }) {
  const [s, setS] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get(id).then((r) => setS(r.result)).catch((e) => setError(e.message))
  }, [id])
  if (error) return <Notice tone="bad">{error}</Notice>
  if (!s) return <p className="text-sm text-slate-500">Loading…</p>
  return (
    <>
      <Section>Profile</Section>
      <DL
        rows={[
          ['Status', <Badge tone={s.active ? 'ok' : 'slate'}>{s.active ? 'Active' : 'Inactive'}</Badge>],
          ['Email', s.email ? <a className="link" href={`mailto:${s.email}`}>{s.email}</a> : '—'],
          ['Mobile', s.mobile ? <a className="link" href={`tel:${s.mobile}`}>{s.mobile}</a> : '—'],
          ['Institute', s.institute_name ? <>{s.institute_name}{s.institute_site && <span className="block text-xs text-slate-500">{s.institute_site}</span>}</> : 'None'],
          ['Joined', fmtDay(s.created_at)],
        ]}
      />
      <Section>Activity</Section>
      <Kpis items={[[fmtNum(s.tests), 'Tests assigned'], [fmtNum(s.packages.length), 'Packages'], [fmtNum(s.attempt_count), 'Attempts']]} />
      <Section>Recent results</Section>
      <MiniList
        empty="No tests attempted yet."
        rows={s.recent_attempts.map((a) => [
          a.test_name,
          <>{a.status === 'submitted' && a.max_score ? <b className="text-slate-800 dark:text-slate-200">{fmtNum(a.score)} / {fmtNum(a.max_score)}</b> : (a.status || '').replace('_', ' ')}<br />{fmtDay(a.at)}</>,
        ])}
      />
      <Section>Packages</Section>
      <MiniList empty="No packages assigned." rows={s.packages.map((p) => [p.name, p.joined_at ? `since ${fmtDay(p.joined_at)}` : ''])} />
    </>
  )
}

export default function Students() {
  const L = useListState((q) => api.list({ ...q, institute_id: q.institute, institute: undefined }), { search: '', status: '', sort: 'newest' }, { size: 25 })
  const { filters, setFilter, list } = L
  const insts = useApi(() => api.institutes().then((d) => d.results || []).catch(() => []))
  const stats = useApi(() => api.stats({ institute_id: filters.institute || undefined }).then((d) => d.stats).catch(() => null), [filters.institute])
  const [open, setOpen] = useState(null)
  const s = stats.data
  const inst = (insts.data || []).find((i) => i._id === filters.institute)

  return (
    <>
      <PageHeader title="Students" subtitle="Students across every institute" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatButton icon="users" value={s && fmtNum(s.total)} label="Students" active={!filters.status} onClick={() => setFilter('status', '')} />
        <StatButton icon="checkCircle" tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" value={s && fmtNum(s.active)} label="Active" active={filters.status === 'active'} onClick={() => setFilter('status', 'active')} />
        <StatButton icon="power" tone="bg-slate-100 text-slate-500 dark:bg-slate-800" value={s && fmtNum(s.inactive)} label="Inactive" active={filters.status === 'inactive'} onClick={() => setFilter('status', 'inactive')} />
        <StatButton icon="plus" tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10" value={s && fmtNum(s.new_this_month)} label="New this month" />
        <StatButton icon="building" tone="bg-violet-50 text-violet-600 dark:bg-violet-500/10" value={s && fmtNum(s.institutes)} label="Institutes" />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 lg:flex-row dark:border-slate-800">
          <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search name, email or mobile" />
          <select className="select" value={filters.institute} onChange={(e) => setFilter('institute', e.target.value)} aria-label="Institute">
            <option value="">All institutes</option>
            {(insts.data || []).map((i) => <option key={i._id} value={i._id}>{i.name}{i.site_url ? ` · ${i.site_url}` : ''} ({fmtNum(i.students)})</option>)}
          </select>
          <select className="select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select className="select lg:ml-auto" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="px-4 pt-3">
          <ActiveFilters
            items={[
              inst && { key: 'i', label: inst.name, onClear: () => setFilter('institute', '') },
              filters.status && { key: 's', label: filters.status === 'active' ? 'Active' : 'Inactive', onClear: () => setFilter('status', '') },
              filters.search && { key: 'q', label: `“${filters.search}”`, onClear: () => setFilter('search', '') },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{['Student', 'Contact', 'Institute', 'Usage', 'Status', 'Joined'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {list.loading ? (
                [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={6} className="td"><div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" /></td></tr>)
              ) : list.error ? (
                <tr><td colSpan={6} className="td text-center text-red-600">{list.error}</td></tr>
              ) : !list.rows.length ? (
                <tr><td colSpan={6} className="td py-10 text-center text-slate-500">{filters.search || filters.status || filters.institute ? 'No students match these filters.' : 'No students yet.'}</td></tr>
              ) : (
                list.rows.map((s) => (
                  <tr key={s._id} className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40" onClick={() => setOpen(s)}>
                    <td className="td"><div className="flex items-center gap-3"><Avatar s={s} /><span className="font-medium text-slate-900 dark:text-white">{fullName(s)}</span></div></td>
                    <td className="td">{s.email ? <a className="link" href={`mailto:${s.email}`} onClick={(e) => e.stopPropagation()}>{s.email}</a> : '—'}<span className="block text-xs text-slate-500">{s.mobile}</span></td>
                    <td className="td">
                      {s.institute_name ? (
                        <button className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs hover:bg-indigo-50 dark:hover:bg-indigo-500/10" onClick={(e) => { e.stopPropagation(); setFilter('institute', s.institute_id) }} title={`Show only ${s.institute_name}`}>
                          <Icon name="building" className="size-3.5 text-slate-400" /> {s.institute_name}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">{s.institute_id ? 'Deleted institute' : 'No institute'}</span>
                      )}
                    </td>
                    <td className="td text-xs text-slate-500">{plural(s.tests, 'test')} · {plural(s.packages, 'package')}</td>
                    <td className="td"><Badge tone={s.active ? 'ok' : 'slate'}>{s.active ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="td text-slate-500">{fmtDay(s.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ListFooter page={L.page} size={L.size} total={list.total} onPage={L.setPage} onSize={L.setSize} sizes={[10, 25, 50, 100]} />
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} icon={open && <Avatar s={open} size="size-11" />} title={open && fullName(open)} subtitle={open?.email}>
        {open && <StudentDetail id={open._id} />}
      </Drawer>
    </>
  )
}
