import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { getReports } from '../api'
import AnswerMix from '../../components/AnswerMix'
import Icon from '../../components/Icon'
import ScoreChart from '../../components/ScoreChart'
import { Badge, Empty, ErrorBox, Loading, PageHeader, Stat } from '../../components/Status'

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 }))

const SORTS = {
  newest: () => 0,
  oldest: (a, b) => b.order - a.order,
  high: (a, b) => (b.pct ?? -1) - (a.pct ?? -1),
  low: (a, b) => (a.pct == null) - (b.pct == null) || (a.pct ?? 0) - (b.pct ?? 0),
}

function stateOf(a) {
  return !a.submitted ? 'pending' : a.passed ? 'passed' : 'failed'
}

function SubjectChip({ accuracy }) {
  if (accuracy == null) return <Badge>Not answered yet</Badge>
  if (accuracy >= 70) return <Badge tone="ok">{accuracy}% · Strong</Badge>
  if (accuracy >= 40) return <Badge tone="warn">{accuracy}% · Keep going</Badge>
  return <Badge tone="bad">{accuracy}% · Needs work</Badge>
}

export default function Reports() {
  const { data, error, loading, reload } = useApi(getReports)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('newest')

  const rows = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    return data.attempts
      .map((a, order) => ({ ...a, order, state: stateOf(a) }))
      .filter((a) => (!q || a.test_name.toLowerCase().includes(q)) && (!filter || a.state === filter))
      .sort((a, b) => SORTS[sort](a, b) || a.order - b.order)
  }, [data, search, filter, sort])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const { stats, breakdown, history, subjects, attempts } = data
  const counts = { passed: 0, failed: 0, pending: 0 }
  attempts.forEach((a) => counts[stateOf(a)]++)
  const delta = stats.latest_delta

  return (
    <>
      <PageHeader
        title="My reports"
        subtitle={
          stats.completed ? (
            <>
              {stats.completed} test{stats.completed === 1 ? '' : 's'} completed
              {delta ? (
                <>
                  {' '}· your latest score is{' '}
                  <span className={delta > 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-red-600'}>
                    {Math.abs(delta)} pts {delta > 0 ? 'above' : 'below'}
                  </span>{' '}
                  your average
                </>
              ) : null}
              .
            </>
          ) : (
            'Your results, strengths and weak areas will appear here after your first test.'
          )
        }
      >
        <Link className="btn" to="/student/tests">
          <Icon name="play" className="size-3.5" /> Take a test
        </Link>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon="tests" label="Tests completed" value={stats.completed} hint={stats.in_progress ? `${stats.in_progress} in progress` : 'none in progress'} />
        <Stat icon="results" tone="amber" label="Average score" value={stats.average != null ? `${stats.average}%` : '—'} hint={stats.best != null ? `best ${stats.best}%` : 'no results yet'} />
        <Stat icon="checkCircle" tone="ok" label="Pass rate" value={stats.pass_rate != null ? `${stats.pass_rate}%` : '—'} hint={`${stats.passed} of ${stats.completed} passed`} />
        <Stat icon="target" tone="slate" label="Accuracy" value={stats.accuracy != null ? `${stats.accuracy}%` : '—'} hint="of questions you answered" />
      </div>

      {stats.completed > 0 && (
        <>
          <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="card lg:col-span-2">
              <div className="card-header">
                <h2 className="card-title">Score history</h2>
                <Badge>last {history.length} test{history.length === 1 ? '' : 's'}</Badge>
              </div>
              <div className="pl-6">
                <ScoreChart points={history} height={220} />
              </div>
            </section>
            <section className="card">
              <h2 className="card-title">Answer breakdown</h2>
              <p className="mt-4 text-3xl font-semibold tabular-nums">{breakdown.questions}</p>
              <p className="mb-4 text-sm text-slate-500">questions across all your tests</p>
              <AnswerMix correct={breakdown.correct} wrong={breakdown.wrong} skipped={breakdown.skipped} className="h-3" />
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ['Correct', breakdown.correct, breakdown.correct_pct, 'bg-emerald-500'],
                  ['Wrong', breakdown.wrong, breakdown.wrong_pct, 'bg-red-500'],
                  ['Skipped', breakdown.skipped, breakdown.skipped_pct, 'bg-slate-300 dark:bg-slate-600'],
                ].map(([label, n, p, sw]) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${sw}`} />
                    <span className="flex-1 text-slate-600 dark:text-slate-300">{label}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                    <span className="w-10 text-right text-slate-400 tabular-nums">{p || 0}%</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {subjects.length > 0 && (
            <section className="card mb-6">
              <div className="card-header">
                <h2 className="card-title">Performance by subject</h2>
                <Badge>weakest first</Badge>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {subjects.map((s) => (
                  <li key={s.name} className="grid grid-cols-1 items-center gap-3 py-3 sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-white" title={s.name}>{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.tests} test{s.tests === 1 ? '' : 's'} · {s.total} questions
                      </p>
                    </div>
                    <div>
                      <AnswerMix correct={s.correct} wrong={s.wrong} skipped={s.skipped} />
                      <p className="mt-1 flex gap-3 text-xs text-slate-500">
                        <span>✓ {s.correct} correct</span>
                        <span>✗ {s.wrong} wrong</span>
                        <span>– {s.skipped} skipped</span>
                      </p>
                    </div>
                    <SubjectChip accuracy={s.accuracy} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">All attempts</h2>
          <Badge>{attempts.length}</Badge>
        </div>
        {attempts.length === 0 ? (
          <Empty icon="results" action={<Link className="btn mt-1" to="/student/tests">Start one now</Link>}>
            You haven&apos;t taken any tests yet.
          </Empty>
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
              <div className="relative lg:w-72">
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-slate-400" />
                <input type="search" className="input pl-10" placeholder="Search by test name" aria-label="Search by test name" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter attempts">
                {[
                  ['', 'All', attempts.length],
                  ['passed', 'Passed', counts.passed],
                  ['failed', 'Below pass mark', counts.failed],
                  ...(counts.pending ? [['pending', 'In progress', counts.pending]] : []),
                ].map(([key, label, n]) => (
                  <button key={key} className={`chip ${filter === key ? 'chip-on' : 'chip-off'}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                    {label} <span className="opacity-70">{n}</span>
                  </button>
                ))}
              </div>
              <select className="select lg:ml-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort attempts">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="high">Highest score</option>
                <option value="low">Lowest score</option>
              </select>
            </div>

            {rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No attempts match your filters.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <span
                      className={`grid size-12 shrink-0 place-items-center rounded-xl text-sm font-semibold tabular-nums ${
                        a.state === 'pending'
                          ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/10'
                          : a.passed
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                            : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                      }`}
                    >
                      {a.state === 'pending' ? <Icon name="hourglass" className="size-5" /> : `${a.pct}%`}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900 dark:text-white" title={a.test_name}>{a.test_name}</p>
                      <p className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                        {a.date && <span>{new Date(a.date).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>}
                        {a.state === 'pending' ? (
                          <span className="font-semibold text-amber-600">In progress</span>
                        ) : a.passed ? (
                          <span className="font-semibold text-emerald-600">Passed</span>
                        ) : (
                          <span className="font-semibold text-red-600">Below pass mark ({a.pass_mark}%)</span>
                        )}
                      </p>
                    </div>
                    {a.submitted && a.correct + a.wrong + a.skipped > 0 && (
                      <div className="hidden w-40 md:block">
                        <AnswerMix correct={a.correct} wrong={a.wrong} skipped={a.skipped} />
                        <p className="mt-1 flex gap-2 text-xs text-slate-500">
                          <span>✓ {a.correct}</span>
                          <span>✗ {a.wrong}</span>
                          <span>– {a.skipped}</span>
                        </p>
                      </div>
                    )}
                    {a.submitted && (
                      <p className="w-20 text-right text-sm tabular-nums">
                        <b>{fmt(a.score)}</b> <span className="text-slate-400">/ {fmt(a.max_score)}</span>
                      </p>
                    )}
                    {a.submitted ? (
                      <Link className="btn-outline btn-sm" to={`/student/results/${a.id}`}>
                        <Icon name="results" className="size-3.5" /> View report
                      </Link>
                    ) : (
                      <Link className="btn btn-sm" to={`/student/exam/${a.test_id}`}>
                        <Icon name="play" className="size-3.5" /> Resume
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </>
  )
}
