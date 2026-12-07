import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { enquiries as api } from '../api'
import { useListState } from '../useListState'
import Drawer, { DL, Section } from '../../components/Drawer'
import { SearchInput, StatButton } from '../../components/Filters'
import Icon from '../../components/Icon'
import ListFooter from '../../components/ListFooter'
import Modal from '../../components/Modal'
import { Badge, PageHeader } from '../../components/Status'
import { useToast } from '../../components/Toast'
import { ago, colorFor, fmtDateTime } from '../../utils/format'

const STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost']
const LABEL = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', won: 'Won', lost: 'Lost' }
const TONE = { new: 'bg-indigo-50 text-indigo-700', contacted: 'bg-sky-50 text-sky-700', qualified: 'bg-amber-50 text-amber-700', won: 'bg-emerald-50 text-emerald-700', lost: 'bg-slate-100 text-slate-500' }
const typeKey = (t) => (t === 'demo' || t === 'demo_request' ? 'demo' : t === 'enquiry' ? 'enquiry' : 'contact')
const TYPE = { demo: ['Demo', 'info'], enquiry: ['Enquiry', 'warn'], contact: ['Contact', 'slate'] }
const digits = (m) => String(m || '').replace(/\D/g, '')
const wa = (m) => {
  const d = digits(m)
  return d.length === 10 ? `91${d}` : d
}
const initials = (n) => (String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('') || '?').toUpperCase()

function StatusSelect({ value, onChange }) {
  return (
    <select className={`rounded-md border-0 py-1 pr-7 pl-2 text-xs font-semibold ${TONE[value] || ''}`} value={value} onChange={(e) => onChange(e.target.value)} onClick={(e) => e.stopPropagation()} aria-label="Status">
      {STATUSES.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
    </select>
  )
}

export default function Enquiries() {
  const toast = useToast()
  const L = useListState(api.list, { search: '', type: '', status: '', range: '' })
  const { filters, setFilter, list } = L
  const stats = useApi(() => api.stats().catch(() => null))
  const [selected, setSelected] = useState(() => new Set())
  const [open, setOpen] = useState(null)
  const [note, setNote] = useState('')
  const [noteMsg, setNoteMsg] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [exporting, setExporting] = useState(false)
  const st = stats.data?.stats

  const quick = (q) => {
    ;['type', 'status', 'range'].forEach((k) => setFilter(k, ''))
    if (q === 'today' || q === '7d') setFilter('range', q)
    if (q === 'demo') setFilter('type', 'demo')
    if (q === 'new') setFilter('status', 'new')
  }
  const quickOn = filters.status === 'new' && !filters.type && !filters.range ? 'new'
    : filters.type === 'demo' && !filters.status && !filters.range ? 'demo'
      : ['today', '7d'].includes(filters.range) && !filters.type && !filters.status ? filters.range
        : !filters.type && !filters.status && !filters.range ? 'all' : ''

  async function setStatus(ids, status) {
    try {
      await Promise.all(ids.map((id) => api.setStatus(id, status)))
      L.setRows((rows) => rows.map((r) => (ids.includes(r._id) ? { ...r, status } : r)))
      if (open && ids.includes(open._id)) setOpen({ ...open, status })
      toast(ids.length > 1 ? `${ids.length} enquiries marked ${LABEL[status]}` : `Marked ${LABEL[status]}`)
      stats.reload()
    } catch (e) {
      toast(e.message, 'bad')
      L.reload()
    }
  }

  async function doDelete() {
    const ids = deleting
    setDeleting(null)
    try {
      const r = await api.remove(ids)
      setSelected((s) => new Set([...s].filter((x) => !ids.includes(x))))
      if (open && ids.includes(open._id)) setOpen(null)
      toast(`Deleted ${r.deleted}`)
      L.afterRemove(ids.length)
      stats.reload()
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  async function saveNote() {
    if (!note.trim()) return setNoteMsg('Write a note first.')
    try {
      await api.comment(open._id, note.trim())
      L.setRows((rows) => rows.map((r) => (r._id === open._id ? { ...r, comment: note.trim() } : r)))
      setNoteMsg('Note saved')
    } catch (e) {
      setNoteMsg(e.message)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const q = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
      const res = await api.exportCsv(q)
      const blob = await res.blob()
      const name = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'enquiries.csv'
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch (e) {
      toast(e.message, 'bad')
    } finally {
      setExporting(false)
    }
  }

  const pageIds = list.rows.map((r) => r._id)
  const allOn = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const toggle = (id) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })

  return (
    <>
      <PageHeader title="Enquiries" subtitle="Leads from every website form">
        <button className="btn-outline" disabled={exporting} onClick={exportCsv}><Icon name="download" className="size-4" /> {exporting ? 'Exporting…' : 'Export CSV'}</button>
      </PageHeader>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatButton icon="inbox" value={st?.total} label="All enquiries" active={quickOn === 'all'} onClick={() => quick('all')} />
        <StatButton icon="calendar" tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10" value={st?.today} label="Today" active={quickOn === 'today'} onClick={() => quick('today')} />
        <StatButton icon="calendarCheck" tone="bg-violet-50 text-violet-600 dark:bg-violet-500/10" value={st?.week} label="Last 7 days" active={quickOn === '7d'} onClick={() => quick('7d')} />
        <StatButton icon="play" tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10" value={st?.demo} label="Demo requests" active={quickOn === 'demo'} onClick={() => quick('demo')} />
        <StatButton icon="sparkles" tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" value={st?.new} label="New, not contacted" active={quickOn === 'new'} onClick={() => quick('new')} />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 lg:flex-row lg:flex-wrap dark:border-slate-800">
          <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search name, email, mobile" />
          <select className="select" value={filters.type} onChange={(e) => setFilter('type', e.target.value)} aria-label="Type">
            <option value="">All types</option><option value="demo">Demo requests</option><option value="enquiry">Enquiries</option><option value="contact">Contact form</option>
          </select>
          <select className="select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
          </select>
          <select className="select" value={filters.range} onChange={(e) => setFilter('range', e.target.value)} aria-label="Date range">
            <option value="">Any time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option>
          </select>
          <select className="select" value={filters.institute} onChange={(e) => setFilter('institute', e.target.value)} aria-label="Site">
            <option value="">All sites</option>
            {(stats.data?.sites || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="none">No site recorded</option>
          </select>
          <button className="btn-ghost lg:ml-auto" onClick={() => ['search', 'type', 'status', 'range', 'institute'].forEach((k) => setFilter(k, ''))}>Reset</button>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-indigo-100 bg-indigo-50 px-4 py-2 text-sm dark:border-indigo-500/20 dark:bg-indigo-500/10">
            <b>{selected.size} selected</b>
            <select className="select py-1" value="" onChange={(e) => e.target.value && setStatus([...selected], e.target.value)} aria-label="Set status">
              <option value="">Set status…</option>
              {STATUSES.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}
            </select>
            <button className="btn-ghost text-red-600" onClick={() => setDeleting([...selected])}><Icon name="trash" className="size-4" /> Delete</button>
            <button className="btn-ghost ml-auto" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="th w-10"><input type="checkbox" className="accent-indigo-600" checked={allOn} onChange={(e) => setSelected((s) => { const n = new Set(s); pageIds.forEach((id) => (e.target.checked ? n.add(id) : n.delete(id))); return n })} aria-label="Select all" /></th>
                {['Lead', 'Contact', 'Request', 'Status', 'Note', 'Received'].map((h) => <th key={h} className="th">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.loading ? (
                [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={7} className="td"><div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" /></td></tr>)
              ) : list.error ? (
                <tr><td colSpan={7} className="td text-center text-red-600">{list.error}</td></tr>
              ) : !list.rows.length ? (
                <tr><td colSpan={7} className="td py-10 text-center text-slate-500">{Object.values(filters).some(Boolean) ? 'No enquiries match these filters.' : 'No enquiries yet. New leads from your website forms will appear here.'}</td></tr>
              ) : (
                list.rows.map((r) => {
                  const [tl, tt] = TYPE[typeKey(r.type)]
                  return (
                    <tr key={r._id} className={`cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${r.status === 'new' ? 'bg-indigo-50/30 dark:bg-indigo-500/5' : ''}`} onClick={() => { setOpen(r); setNote(r.comment || ''); setNoteMsg('') }}>
                      <td className="td" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="accent-indigo-600" checked={selected.has(r._id)} onChange={() => toggle(r._id)} aria-label="Select" /></td>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white" style={{ background: colorFor(r.name) }}>{initials(r.name)}</span>
                          <div className="min-w-0"><p className="font-medium text-slate-900 dark:text-white">{r.name || 'Unknown'}</p><p className="max-w-40 truncate text-xs text-slate-500">{r.organisation || r.site}</p></div>
                        </div>
                      </td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        {r.mobile && <a className="block hover:underline" href={`tel:${digits(r.mobile)}`}>{r.mobile}</a>}
                        {r.email && <a className="block max-w-48 truncate text-xs text-slate-500 hover:underline" href={`mailto:${r.email}`}>{r.email}</a>}
                        {r.mobile && <a className="text-xs font-medium text-emerald-600 hover:underline" href={`https://wa.me/${wa(r.mobile)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                      </td>
                      <td className="td max-w-72 whitespace-normal">
                        <p><Badge tone={tt}>{tl}</Badge> <span className="font-medium">{r.subject}</span></p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{r.message}</p>
                      </td>
                      <td className="td"><StatusSelect value={r.status} onChange={(v) => setStatus([r._id], v)} /></td>
                      <td className="td max-w-48 truncate text-xs text-slate-500">{r.comment || '—'}</td>
                      <td className="td text-right text-xs text-slate-500" title={fmtDateTime(r.created_at)}>{ago(r.created_at) || '—'}{r.site && <span className="block">{r.site}</span>}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <ListFooter page={L.page} size={L.size} total={list.total} onPage={L.setPage} onSize={L.setSize} />
      </div>

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        icon={open && <span className="grid size-11 shrink-0 place-items-center rounded-full font-semibold text-white" style={{ background: colorFor(open.name) }}>{initials(open.name)}</span>}
        title={open?.name || 'Unknown'}
        subtitle={open && `${fmtDateTime(open.created_at)}${open.site ? ` · ${open.site}` : ''}`}
        footer={open && <button className="btn-danger" onClick={() => setDeleting([open._id])}><Icon name="trash" className="size-4" /> Delete</button>}
      >
        {open && (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              {open.mobile && <a className="btn btn-sm bg-emerald-600 hover:bg-emerald-500" href={`https://wa.me/${wa(open.mobile)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              {open.mobile && <a className="btn-outline btn-sm" href={`tel:${digits(open.mobile)}`}><Icon name="phone" className="size-3.5" /> Call</a>}
              {open.email && <a className="btn-outline btn-sm" href={`mailto:${open.email}`}><Icon name="mail" className="size-3.5" /> Email</a>}
            </div>
            <DL
              rows={[
                ['Type', TYPE[typeKey(open.type)][0]],
                ['Mobile', open.mobile],
                ['Email', open.email],
                ['Organisation', open.organisation],
                ['Organisation type', open.orgType],
                ['Candidates', open.candidateRange],
                ['Exam type / needs', open.exam_type],
                ['Page', open.source_page],
                ['Subject', open.subject],
                ['Message', open.message && <span className="whitespace-pre-wrap">{open.message}</span>],
                ['Campaign', open.utm && Object.keys(open.utm).length ? Object.entries(open.utm).map(([k, v]) => `${k.replace('utm_', '')}: ${v}`).join(', ') : ''],
              ].filter(([, v]) => v)}
            />
            <Section>Follow-up</Section>
            <label className="field mb-3">Status<StatusSelect value={open.status} onChange={(v) => setStatus([open._id], v)} /></label>
            <label className="field">Note<textarea className="input" rows={3} value={note} onChange={(e) => { setNote(e.target.value); setNoteMsg('') }} /></label>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className={`text-sm ${noteMsg === 'Note saved' ? 'text-emerald-600' : 'text-red-600'}`}>{noteMsg}</span>
              <button className="btn btn-sm" onClick={saveNote}>Save note</button>
            </div>
          </>
        )}
      </Drawer>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete enquiries?" size="sm" footer={<><button className="btn-outline" onClick={() => setDeleting(null)}>Cancel</button><button className="btn-danger" onClick={doDelete}>Delete</button></>}>
        <p className="text-sm text-slate-600 dark:text-slate-300">Delete {deleting?.length} enquir{deleting?.length > 1 ? 'ies' : 'y'}? This cannot be undone.</p>
      </Modal>
    </>
  )
}
