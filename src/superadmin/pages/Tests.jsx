import { useEffect, useState } from 'react'
import { useApi } from '../../api/useApi'
import { tests as api } from '../api'
import { useListState } from '../useListState'
import Drawer, { DL, Kpis, MiniList, Section } from '../../components/Drawer'
import { ActiveFilters, SearchInput, StatButton } from '../../components/Filters'
import Icon from '../../components/Icon'
import ListFooter from '../../components/ListFooter'
import Modal from '../../components/Modal'
import { Badge, Notice, PageHeader } from '../../components/Status'
import Switch from '../../components/Switch'
import { useToast } from '../../components/Toast'
import { fmtDateTime, fmtDay, fmtNum, plural } from '../../utils/format'

const AVAIL = { live: ['Live', 'ok'], scheduled: ['Scheduled', 'info'], ended: ['Ended', 'slate'], draft: ['Draft', 'warn'] }
const duration = (m) => (!m ? 'No limit' : m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
const Avail = ({ a }) => <Badge tone={(AVAIL[a] || [])[1]}>{(AVAIL[a] || [a])[0]}</Badge>

function TestDetail({ id, onSaved }) {
  const toast = useToast()
  const [t, setT] = useState(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [saveErr, setSaveErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api
      .get(id)
      .then((r) => {
        setT(r.result)
        setName(r.result.test_name || '')
        setDesc(r.result.description || '')
      })
      .catch((e) => setError(e.message))
  }, [id])
  if (error) return <Notice tone="bad">{error}</Notice>
  if (!t) return <p className="text-sm text-slate-500">Loading…</p>

  async function save(e) {
    e.preventDefault()
    if (!name.trim()) return setSaveErr('Enter a test name.')
    setBusy(true)
    setSaveErr('')
    try {
      await api.update(id, { test_name: name.trim(), description: desc })
      toast('Test updated')
      onSaved(id, { test_name: name.trim(), description: desc })
    } catch (err) {
      setSaveErr(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save}>
      {saveErr && <div className="mb-3"><Notice tone="bad">{saveErr}</Notice></div>}
      <Section>Details</Section>
      <label className="field mb-3">Test name<input className="input" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">Description<textarea className="input" rows={3} maxLength={2000} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
      <div className="mt-3 flex justify-end"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
      <Section>Results</Section>
      <Kpis items={[[fmtNum(t.attempts), `Taken${t.in_progress ? ` · ${fmtNum(t.in_progress)} in progress` : ''}`], [t.avg_score != null ? `${t.avg_score}%` : '—', 'Average score'], [t.pass_rate != null ? `${t.pass_rate}%` : '—', 'Passed']]} />
      <Section>Settings</Section>
      <DL
        rows={[
          ['Availability', <Avail a={t.availability} />],
          ['Opens', fmtDateTime(t.start_date)],
          ['Closes', fmtDateTime(t.end_date)],
          ['Duration', duration(t.time_limit)],
          ['Questions', `${fmtNum(t.questions)}${t.total_marks ? ` · ${fmtNum(t.total_marks)} marks` : ''}`],
          ['Pass mark', t.passing_percentage != null ? `${t.passing_percentage}%` : '—'],
          ['Negative marking', t.negative_marking ? 'Yes' : 'No'],
          t.question_time && ['Time per question', `${fmtNum(t.question_time)} s`],
          ['Created', fmtDay(t.created_at)],
        ]}
      />
      <Section>Subjects</Section>
      <MiniList empty="No subjects set." rows={t.subjects.map((s) => [s.name, plural(s.questions, 'question')])} />
      <Section>Recent attempts</Section>
      <MiniList
        empty="No one has taken this test yet."
        rows={t.recent_attempts.map((a) => [
          <span className={a.student.startsWith('Institute admin') ? 'text-slate-400 italic' : ''}>{a.student}</span>,
          <>{a.status === 'submitted' ? <b className="text-slate-800 dark:text-slate-200">{fmtNum(a.score)} / {fmtNum(a.max_score)}</b> : 'In progress'}<br />{fmtDay(a.at)}</>,
        ])}
      />
      <Section>Packages</Section>
      <MiniList empty="Not included in any package." rows={t.packages.map((p) => [p, ''])} />
    </form>
  )
}

export default function Tests() {
  const toast = useToast()
  const L = useListState(api.list, { search: '', status: '', availability: '', sort: 'newest' })
  const { filters, setFilter, list } = L
  const insts = useApi(() => api.institutes().then((d) => d.results || []).catch(() => []))
  const stats = useApi(() => api.stats({ institute: filters.institute || undefined }).then((d) => d.stats).catch(() => null), [filters.institute])
  const [open, setOpen] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind: 'publish'|'delete', t, publish }
  const s = stats.data
  const inst = (insts.data || []).find((i) => i._id === filters.institute)

  async function run() {
    const { kind, t, publish } = confirm
    setConfirm(null)
    try {
      if (kind === 'delete') {
        await api.remove(t._id)
        toast('Test deleted')
        L.afterRemove()
      } else {
        await api.update(t._id, { status: publish ? 'published' : 'draft' })
        toast(publish ? 'Test published' : 'Test moved to drafts')
        L.reload()
      }
      stats.reload()
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  return (
    <>
      <PageHeader title="Tests" subtitle="Tests created by every institute" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatButton icon="tests" value={s && fmtNum(s.total)} label="Tests" active={!filters.status && !filters.availability} onClick={() => { setFilter('status', ''); setFilter('availability', '') }} />
        <StatButton icon="play" tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" value={s && fmtNum(s.live)} label="Live now" active={filters.availability === 'live'} onClick={() => setFilter('availability', 'live')} />
        <StatButton icon="checkCircle" tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10" value={s && fmtNum(s.published)} label="Published" active={filters.status === 'published'} onClick={() => setFilter('status', 'published')} />
        <StatButton icon="edit" tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10" value={s && fmtNum(s.drafts)} label="Drafts" active={filters.status === 'draft'} onClick={() => setFilter('status', 'draft')} />
        <StatButton icon="users" tone="bg-pink-50 text-pink-600 dark:bg-pink-500/10" value={s && fmtNum(s.attempts)} label="Attempts" />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 lg:flex-row lg:flex-wrap dark:border-slate-800">
          <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search tests" />
          <select className="select" value={filters.institute} onChange={(e) => setFilter('institute', e.target.value)} aria-label="Institute">
            <option value="">All institutes</option>
            {(insts.data || []).map((i) => <option key={i._id} value={i._id}>{i.name}{i.site_url ? ` · ${i.site_url}` : ''} ({fmtNum(i.tests)})</option>)}
          </select>
          <select className="select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
          <select className="select" value={filters.availability} onChange={(e) => setFilter('availability', e.target.value)} aria-label="Availability">
            <option value="">Any availability</option>
            <option value="live">Live now</option>
            <option value="scheduled">Scheduled</option>
            <option value="ended">Ended</option>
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
              filters.status && { key: 's', label: filters.status === 'published' ? 'Published' : 'Draft', onClear: () => setFilter('status', '') },
              filters.availability && { key: 'a', label: AVAIL[filters.availability][0], onClear: () => setFilter('availability', '') },
              filters.search && { key: 'q', label: `“${filters.search}”`, onClear: () => setFilter('search', '') },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{['Test', 'Institute', 'Paper', 'Availability', 'Taken', 'Avg score', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {list.loading ? (
                [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={8} className="td"><div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" /></td></tr>)
              ) : list.error ? (
                <tr><td colSpan={8} className="td text-center text-red-600">{list.error}</td></tr>
              ) : !list.rows.length ? (
                <tr><td colSpan={8} className="td py-10 text-center text-slate-500">{Object.values(filters).some((v) => v && v !== 'newest') ? 'No tests match these filters.' : 'No tests yet.'}</td></tr>
              ) : (
                list.rows.map((t) => (
                  <tr key={t._id} className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40" onClick={() => setOpen(t)}>
                    <td className="td max-w-72">
                      <p className="truncate font-medium text-slate-900 dark:text-white">{t.test_name || 'Untitled test'}</p>
                      <p className="truncate text-xs text-slate-500" title={t.description}>{t.description || `Added ${fmtDay(t.created_at)}`}</p>
                    </td>
                    <td className="td">
                      {t.institute ? (
                        <button className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs hover:bg-indigo-50 dark:hover:bg-indigo-500/10" onClick={(e) => { e.stopPropagation(); setFilter('institute', t.institute_id) }}>
                          <Icon name="building" className="size-3.5 text-slate-400" /> {t.institute}
                        </button>
                      ) : <span className="text-xs text-slate-400">No institute</span>}
                    </td>
                    <td className="td text-xs"><span className="block">{plural(t.questions, 'question')}</span><span className="text-slate-500">{duration(t.time_limit)}{t.total_marks ? ` · ${fmtNum(t.total_marks)} marks` : ''}</span></td>
                    <td className="td text-xs">
                      <Avail a={t.availability} />
                      <span className="mt-1 block text-slate-500">{!t.start_date && !t.end_date ? 'Always open' : `${fmtDay(t.start_date) === '—' ? 'Any time' : fmtDay(t.start_date)} – ${fmtDay(t.end_date) === '—' ? 'no end' : fmtDay(t.end_date)}`}</span>
                    </td>
                    <td className="td tabular-nums"><b>{fmtNum(t.attempts)}</b>{t.in_progress > 0 && <span className="block text-xs text-slate-500">{fmtNum(t.in_progress)} in progress</span>}</td>
                    <td className="td">
                      {t.avg_score == null ? '—' : (
                        <span className="flex items-center gap-2" title={t.pass_rate != null ? `${t.pass_rate}% passed` : ''}>
                          <span className="h-1.5 w-14 rounded-full bg-slate-100 dark:bg-slate-800"><span className="block h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(100, Math.max(0, t.avg_score))}%` }} /></span>
                          <b className="text-xs">{t.avg_score}%</b>
                        </span>
                      )}
                    </td>
                    <td className="td" onClick={(e) => e.stopPropagation()}>
                      <Switch checked={t.status === 'published'} onChange={(v) => setConfirm({ kind: 'publish', t, publish: v })} label="Published" onLabel="Published" offLabel="Draft" />
                    </td>
                    <td className="td" onClick={(e) => e.stopPropagation()}>
                      <button className="btn-ghost text-red-600" onClick={() => setConfirm({ kind: 'delete', t })} aria-label="Delete" title="Delete"><Icon name="trash" className="size-4" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ListFooter page={L.page} size={L.size} total={list.total} onPage={L.setPage} onSize={L.setSize} />
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.test_name || 'Test'} subtitle={open?.institute}>
        {open && <TestDetail id={open._id} onSaved={(id, patch) => { L.setRows((rows) => rows.map((r) => (r._id === id ? { ...r, ...patch } : r))); setOpen((o) => ({ ...o, ...patch })) }} />}
      </Drawer>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        size="sm"
        title={confirm?.kind === 'delete' ? 'Delete test?' : confirm?.publish ? 'Publish test?' : 'Unpublish test?'}
        footer={
          <>
            <button className="btn-outline" onClick={() => setConfirm(null)}>Cancel</button>
            <button className={confirm?.kind === 'delete' ? 'btn-danger' : 'btn'} onClick={run}>{confirm?.kind === 'delete' ? 'Delete' : confirm?.publish ? 'Publish' : 'Unpublish'}</button>
          </>
        }
      >
        {confirm && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {confirm.kind === 'delete'
              ? <>“{confirm.t.test_name}” will be deleted. This cannot be undone.{confirm.t.attempts ? ` ${plural(confirm.t.attempts, 'student attempt')} will lose the test they belong to.` : ''}</>
              : confirm.publish
                ? `Students of ${confirm.t.institute || 'the institute'} will be able to take “${confirm.t.test_name}”.`
                : `Students of ${confirm.t.institute || 'the institute'} won't be able to take “${confirm.t.test_name}” until it's published again.`}
          </p>
        )}
      </Modal>
    </>
  )
}
