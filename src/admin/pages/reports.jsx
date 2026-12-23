// Test attempt reports. Backend: controllers/admin/reportsController.py (/api/admin/reports)
import { BarChart3, ChevronLeft, ChevronRight, CircleCheck, CircleX, Clock, Eye, Printer, Trash2, Trophy, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, LoadError, PageNotice } from '../components/dialogs'
import { Html } from '../components/RichText'
import { Badge, Button, Card, IconButton, Notice, PageHeader, Person, SearchInput, Segmented, Select, StatCard, StatGrid, Table, Toolbar, cx } from '../components/ui'
import { fmtDateTime, plainText, plural, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'
import { contentOf } from '../lib/questions'
import ScoreBar from '../components/ScoreBar'

const API = '/api/admin/reports/'
const PAGE_SIZE = 20
const pctOf = (a) => (a.status === 'submitted' && a.max_score ? Math.max(0, Math.min(100, Math.round((a.score / a.max_score) * 100))) : null)
const fmtMarks = (n) => (n == null ? '—' : Number.isInteger(Number(n)) ? String(n) : Number(n).toFixed(2).replace(/0+$/, ''))
const fmtDuration = (sec) => {
  const s = Math.round(Number(sec) || 0)
  if (!s) return '—'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`
}

export function ReportsPage() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const key = `${search}|${status}`
  const [page, setPage] = usePage(key)
  const [selected, setSelected] = useSelection(key)
  const [confirm, setConfirm] = useState(null)
  const [notice, setNotice] = useState(null)

  const res = useApi(API, { page, size: PAGE_SIZE, search, status })
  const all = useApi(API, { size: 1 })
  const submitted = useApi(API, { size: 1, status: 'submitted' })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.data)
  const total = all.stale?.total
  const done = submitted.stale?.total
  const reloadAll = () => [res, all, submitted].forEach((r) => r.reload())

  return (
    <>
      <PageHeader
        preview={false}
        title="Reports"
        subtitle="Every test attempt by your students."
        actions={selected.length > 0 && <Button variant="danger" icon={Trash2} onClick={() => setConfirm(selected)}>Delete {selected.length} selected</Button>}
      />
      <StatGrid>
        <StatCard icon={BarChart3} label="Attempts" value={total == null ? '…' : total.toLocaleString()} />
        <StatCard icon={CircleCheck} label="Submitted" value={done == null ? '…' : done.toLocaleString()} tone="green" />
        <StatCard icon={Clock} label="In progress" value={total == null || done == null ? '…' : (total - done).toLocaleString()} tone="amber" />
        <StatCard icon={Users} label={search || status ? 'Matching filters' : 'This page'} value={shown ? (search || status ? shown.total : rows.length).toLocaleString() : '…'} tone="purple" />
      </StatGrid>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="reports" />
      <Toolbar>
        <SearchInput placeholder="Search by student or test name…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'submitted', label: 'Submitted' }, { value: 'in_progress', label: 'In progress' }]} />
        {(text || status) && <Button variant="ghost" onClick={() => { setText(''); setStatus('') }}>Clear</Button>}
      </Toolbar>
      <Table
        selectable
        selected={selected}
        onSelect={setSelected}
        loading={res.loading}
        rows={rows}
        empty={search || status ? 'No attempts match your filters.' : 'No test attempts yet.'}
        pagination={{ page, pageSize: PAGE_SIZE, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'student', label: 'Student', render: (r) => <Link to={`/admin/students/${r.student_id}`}><Person name={r.student_name || 'Unknown'} /></Link> },
          { key: 'test', label: 'Test', render: (r) => <Link to={`/admin/tests/${r.test_id}`} className="hover:text-brand">{r.test_name}</Link> },
          { key: 'score', label: 'Score', render: (r) => (pctOf(r) == null ? '—' : <div className="grid gap-1"><b className="tabular-nums">{fmtMarks(r.score)} / {fmtMarks(r.max_score)}</b><ScoreBar pct={pctOf(r)} /></div>) },
          { key: 'cws', label: 'Correct / wrong / skipped', mobile: false, render: (r) => (r.status === 'submitted' ? `${r.correct ?? 0} / ${r.wrong ?? 0} / ${r.skipped ?? 0}` : '—') },
          { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'submitted' ? 'green' : 'amber'} dot>{r.status === 'submitted' ? 'Submitted' : 'In progress'}</Badge> },
          { key: 'date', label: 'Date', render: (r) => fmtDateTime(r.submitted_at || r.started_at) },
          { key: 'a', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><Link to={`/admin/reports/${r.id}`} aria-label="View" title="View" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Eye className="size-4" /></Link><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setConfirm([r.id])} /></div> },
        ]}
      />
      {confirm && (
        <ConfirmModal
          title={confirm.length === 1 ? 'Delete attempt?' : `Delete ${confirm.length} attempts?`}
          message="The student's attempt and its score will be removed permanently."
          onConfirm={async () => {
            if (confirm.length === 1) await request(`${API}${confirm[0]}`, { method: 'DELETE' })
            else await request(`${API}delete-multiple`, { method: 'POST', body: { ids: confirm } })
            setSelected((s) => s.filter((id) => !confirm.includes(id)))
            setNotice({ tone: 'success', text: `${plural(confirm.length, 'attempt')} deleted.` })
            setConfirm(null)
            reloadAll()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

const STATE_STYLE = { correct: 'bg-green-500 text-white', wrong: 'bg-red-500 text-white', skipped: 'bg-page text-ink-2 ring-1 ring-line' }
const stateOf = (q) => (q.student_answer == null || (Array.isArray(q.student_answer) && !q.student_answer.length) ? 'skipped' : q.is_correct ? 'correct' : 'wrong')
const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])

export function ReportDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const result = useApi(`${API}${id}`)
  const solution = useApi(result.data ? `${API}${id}/solution` : null)
  const [filter, setFilter] = useState('All')
  const [cur, setCur] = useState(0) // which question is open, among the filtered ones
  const [confirm, setConfirm] = useState(false)
  const r = result.data?.result

  if (!r) {
    // An attempt still in progress has no result yet (400 "Test not yet submitted").
    if (result.error?.status === 400)
      return (
        <>
          <PageHeader preview={false} title="Attempt in progress" back={{ to: '/admin/reports', label: 'Reports' }} />
          <Notice tone="info">{result.error.message}. The report appears once the student submits the test.</Notice>
        </>
      )
    return <DetailState res={result} back={{ to: '/admin/reports', label: 'Reports' }} what="this report" icon={BarChart3} />
  }

  const questions = solution.data?.data?.questions ?? []
  const pct = Math.round(r.percentage ?? (r.max_score ? (r.score / r.max_score) * 100 : 0))
  const visible = questions.map((q, i) => ({ ...q, n: i + 1, state: stateOf(q) })).filter((q) => filter === 'All' || q.state === filter.toLowerCase())
  const sections = Object.entries(r.section_scores || {})
  const idx = Math.min(cur, Math.max(visible.length - 1, 0))
  const q = visible[idx]
  const pick = (f) => { setFilter(f); setCur(0) }

  return (
    <>
      <PageHeader
        preview={false}
        title={r.test_name || 'Test report'}
        subtitle={`${r.student_name} · ${fmtDateTime(r.submitted_at)}${r.attempt_number > 1 ? ` · attempt ${r.attempt_number}` : ''}`}
        back={{ to: '/admin/reports', label: 'Reports' }}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete</Button>
          </>
        }
      />
      {(() => {
        const correctN = r.correct ?? 0
        const wrongN = r.wrong ?? 0
        const skippedN = r.skipped ?? 0
        const totalQ = correctN + wrongN + skippedN
        const attempted = correctN + wrongN
        const accuracy = attempted ? Math.round((correctN / attempted) * 100) : 0
        const share = (n) => (totalQ ? `${(n / totalQ) * 100}%` : '0%')
        const ring = Math.max(0, Math.min(100, pct))
        const stats = [
          { label: 'Correct', value: correctN, icon: CircleCheck, tone: 'text-green-600 bg-green-50' },
          { label: 'Wrong', value: wrongN, icon: CircleX, tone: 'text-red-600 bg-red-50' },
          { label: 'Skipped', value: skippedN, icon: Clock, tone: 'text-amber-600 bg-amber-50' },
          { label: 'Time taken', value: fmtDuration(r.time_spent), sub: r.time_limit ? `of ${r.time_limit} min` : null, icon: Trophy, tone: 'text-brand bg-brand-soft' },
        ]
        return (
          <Card className="mb-5" padded={false}>
            <div className="grid divide-y divide-line lg:grid-cols-[300px_1fr] lg:divide-x lg:divide-y-0">
              {/* score */}
              <div className="flex items-center gap-5 p-5">
                <div className="relative size-24 shrink-0">
                  <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" className="stroke-line" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15.9" fill="none" className="stroke-brand" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${ring} 100`} pathLength="100" />
                  </svg>
                  <div className="absolute inset-0 grid place-items-center text-lg font-extrabold tabular-nums">{pct}%</div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-wide text-ink-2 uppercase">Score</div>
                  <div className="text-3xl font-extrabold tabular-nums">{fmtMarks(r.score)}<span className="text-base font-semibold text-ink-2"> / {fmtMarks(r.max_score)}</span></div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
                    <span>Rank <b className="text-ink">{r.rank ?? '—'}</b> of {r.total_participants ?? '—'}</span>
                    {r.percentile != null && <span>Percentile <b className="text-ink">{r.percentile}</b></span>}
                  </div>
                </div>
              </div>

              {/* breakdown */}
              <div className="grid gap-4 p-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {stats.map(({ label, value, sub, icon: Icon, tone }) => (
                    <div key={label} className="flex min-w-0 items-center gap-3">
                      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', tone)}><Icon className="size-5" /></span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-ink-2">{label}</div>
                        <div className="truncate text-lg font-extrabold tabular-nums">{value}{sub && <span className="ml-1 text-xs font-medium text-ink-2">{sub}</span>}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-page" role="img" aria-label={`${correctN} correct, ${wrongN} wrong, ${skippedN} skipped`}>
                    <div className="bg-green-500" style={{ width: share(correctN) }} />
                    <div className="bg-red-500" style={{ width: share(wrongN) }} />
                    <div className="bg-amber-300" style={{ width: share(skippedN) }} />
                  </div>
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-ink-2">
                    <span>Attempted <b className="text-ink">{attempted}</b> of {totalQ}</span>
                    <span>Accuracy <b className="text-ink">{accuracy}%</b></span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        )
      })()}
      {sections.length > 1 && (
        <Card title="By subject" className="mb-5">
          <Table
            footer={false}
            rows={sections.map(([sid, s]) => ({ id: sid, ...s }))}
            columns={[
              { key: 'subject_name', label: 'Subject', render: (s) => <b>{s.subject_name || 'Subject'}</b> },
              { key: 'score', label: 'Score', render: (s) => `${fmtMarks(s.score)}${s.max_score != null ? ` / ${fmtMarks(s.max_score)}` : ''}` },
              { key: 'cws', label: 'Correct / wrong / skipped', render: (s) => `${s.correct ?? 0} / ${s.wrong ?? 0} / ${s.skipped ?? 0}` },
            ]}
          />
        </Card>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <Card title="Solutions" actions={<Segmented options={['All', 'Correct', 'Wrong', 'Skipped']} value={filter} onChange={pick} />}>
          <LoadError res={solution} what="the solutions" />
          {!solution.data && solution.loading ? (
            <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading solutions…</div>
          ) : visible.length === 0 ? (
            <div className="grid min-h-32 place-items-center text-sm text-ink-2">No {filter === 'All' ? '' : filter.toLowerCase() + ' '}questions.</div>
          ) : (
            <div className="grid gap-3">
              <div className="grid gap-2.5 rounded-xl bg-page/70 p-3">
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={idx === 0} onClick={() => setCur(idx - 1)}>Previous</Button>
                  <Select
                    value={idx}
                    onChange={(e) => setCur(Number(e.target.value))}
                    options={visible.map((v, i) => ({ value: i, label: `Question ${v.n} · ${v.state[0].toUpperCase()}${v.state.slice(1)}` }))}
                    className="h-8 min-w-0 flex-1 text-[13px] sm:max-w-60"
                    aria-label="Go to question"
                  />
                  <span className="hidden text-xs text-ink-2 sm:inline">{idx + 1} of {visible.length}</span>
                  <Button size="sm" variant="secondary" className="ml-auto" disabled={idx >= visible.length - 1} onClick={() => setCur(idx + 1)}>Next <ChevronRight className="size-3.5" /></Button>
                </div>
              </div>
              {(() => {
                const c = contentOf(q)
                const correct = asList(q.correct_answer)
                const given = asList(q.student_answer)
                return (
                  <div key={q.question_id} id={`q${q.n}`} className="rounded-xl border border-line p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <b className="text-sm">Question {q.n}</b>
                      {q.state === 'correct' ? <Badge tone="green">Correct · +{fmtMarks(q.marks)}</Badge> : q.state === 'wrong' ? <Badge tone="red">Wrong{q.neg_marks ? ` · −${fmtMarks(q.neg_marks)}` : ''}</Badge> : <Badge>Skipped</Badge>}
                    </div>
                    <Html html={c.question} className="text-sm" />
                    {c.options.length > 0 ? (
                      <ol className="mt-3 grid gap-1.5 text-sm">
                        {c.options.map((o, i) => {
                          const isRight = correct.includes(i)
                          const picked = given.map(Number).includes(i)
                          return (
                            <li key={i} className={cx('flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5', isRight ? 'border-green-300 bg-green-50 text-green-800' : picked ? 'border-red-300 bg-red-50 text-red-700' : 'border-line')}>
                              <span><b className="mr-1">{String.fromCharCode(65 + i)}.</b>{plainText(o)}</span>
                              {picked && <span className="text-xs font-semibold">Student's answer</span>}
                            </li>
                          )
                        })}
                      </ol>
                    ) : (
                      given.length > 0 && <div className="mt-2 text-sm"><b>Student's answer:</b> {given.join(', ')}</div>
                    )}
                    {c.solution && <div className="mt-3 rounded-lg bg-page p-3 text-xs text-ink-2"><b className="text-ink">Solution:</b> <Html html={c.solution} className="inline" /></div>}
                  </div>
                )
              })()}
              <div className="flex items-center justify-between gap-2">
                <Button variant="secondary" icon={ChevronLeft} disabled={idx === 0} onClick={() => setCur(idx - 1)}>Previous</Button>
                <span className="text-xs text-ink-2">{idx + 1} of {visible.length}</span>
                <Button variant="secondary" disabled={idx >= visible.length - 1} onClick={() => setCur(idx + 1)}>Next <ChevronRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </Card>
        <Card title="Question map">
          <div className="grid grid-cols-6 gap-2">
            {questions.map((q, i) => (
              <button type="button" key={q.question_id} onClick={() => {
                // Stay in the current filter when the question is part of it; otherwise show All.
                const at = visible.findIndex((v) => v.question_id === q.question_id)
                if (at >= 0) setCur(at)
                else { setFilter('All'); setCur(i) }
              }} className={cx('grid aspect-square place-items-center rounded-lg text-xs font-bold', STATE_STYLE[stateOf(q)], q && visible[idx]?.question_id === q.question_id && 'ring-2 ring-brand ring-offset-1')}>{i + 1}</button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink-2">
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-green-500" />Correct</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-red-500" />Wrong</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-page ring-1 ring-line" />Skipped</span>
          </div>
        </Card>
      </div>
      {confirm && (
        <ConfirmModal
          title="Delete attempt?"
          message="This attempt and its score will be removed permanently."
          onConfirm={async () => {
            await request(`${API}${id}`, { method: 'DELETE' })
            navigate('/admin/reports', { replace: true })
          }}
          onClose={() => setConfirm(false)}
        />
      )}
    </>
  )
}
