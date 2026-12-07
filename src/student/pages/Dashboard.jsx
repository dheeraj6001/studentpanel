import { Link } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { useAuth } from '../../auth/AuthContext'
import { getDashboard } from '../api'
import { useStudentModules } from '../StudentApp'
import Icon from '../../components/Icon'
import ScoreChart from '../../components/ScoreChart'
import { Badge, ErrorBox, Loading, Stat } from '../../components/Status'
import { ScoreRing } from './Result'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const SHORTCUTS = [
  ['/student/tests', 'tests', 'Tests', null],
  ['/student/packages', 'packages', 'Packages', 'tests'],
  ['/student/attendance', 'calendarCheck', 'Attendance', 'attendance'],
  ['/student/books', 'book', 'Books', 'ebooks'],
  ['/student/documents', 'documents', 'Documents', 'documents'],
  ['/student/bookmarks', 'bookmark', 'Bookmarks', null],
  ['/student/news', 'megaphone', 'News', null],
]

function Card({ title, action, chip, children }) {
  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">{title}</h2>
        <div className="flex items-center gap-3">
          {chip && <Badge>{chip}</Badge>}
          {action}
        </div>
      </div>
      {children}
    </section>
  )
}

function Empty({ icon, children }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500">
      <Icon name={icon} className="size-7 text-slate-300 dark:text-slate-600" />
      {children}
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const modules = useStudentModules()
  const { data, error, loading, reload } = useApi(getDashboard)

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const { stats, attendance, up_next: upNext, up_next_total: upNextTotal, in_progress: inProgress, recent, trend } = data
  const firstName = (user?.name || '').split(' ')[0]
  const next = upNext[0] && !upNext[0].upcoming ? upNext[0] : null
  const has = (m) => !modules || modules.includes(m)

  let line
  if (inProgress.length) line = 'You have an unfinished test. Pick up where you left off.'
  else if (stats.remaining)
    line = `${stats.remaining} test${stats.remaining === 1 ? '' : 's'} waiting for you${stats.best != null ? ` · your best score so far is ${stats.best}%` : ''}.`
  else if (stats.available) line = "You're all caught up on your tests. Review your reports to see where to improve."
  else line = "You're not enrolled in any tests yet. Pick a package to get started."

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white shadow-lg shadow-indigo-500/20 sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-sm text-indigo-200">
              {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
              {greeting()}
              {firstName ? `, ${firstName}` : ''} 👋
            </h1>
            <p className="mt-2 max-w-xl text-indigo-100">{line}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {inProgress.length ? (
                <Link className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50" to={`/student/exam/${inProgress[0].test_id}`}>
                  <Icon name="play" className="size-4" /> Resume <span className="max-w-48 truncate font-normal">{inProgress[0].test_name}</span>
                </Link>
              ) : next ? (
                <Link className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50" to={`/student/exam/${next.id}`}>
                  <Icon name="play" className="size-4" /> Start <span className="max-w-48 truncate font-normal">{next.name}</span>
                </Link>
              ) : stats.available ? (
                <Link className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" to="/student/tests">
                  Browse tests
                </Link>
              ) : (
                has('tests') && (
                  <Link className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" to="/student/packages">
                    <Icon name="packages" className="size-4" /> Explore packages
                  </Link>
                )
              )}
              <Link className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/15" to="/student/reports">
                <Icon name="results" className="size-4" /> My reports
              </Link>
            </div>
          </div>
          <div className="self-center rounded-full bg-white/95 p-1.5 text-slate-900">
            <ScoreRing pct={stats.average ?? 0} label={stats.average != null ? `${stats.average}%` : '—'} sub="Avg score" size="size-32" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon="tests" label="Tests available" value={stats.available} hint={`${stats.remaining} still to take`} />
        <Stat icon="checkCircle" tone="ok" label="Tests completed" value={stats.completed} hint={`across ${stats.packages} package${stats.packages === 1 ? '' : 's'}`} />
        <Stat icon="trophy" tone="amber" label="Best score" value={stats.best != null ? `${stats.best}%` : '—'} hint={stats.average != null ? `average ${stats.average}%` : 'no results yet'} />
        <Stat
          icon="calendarCheck"
          tone="slate"
          label="Attendance"
          value={attendance ? `${Math.round(attendance.percentage || 0)}%` : '—'}
          hint={attendance ? `${attendance.present} of ${attendance.total} classes` : 'no classes recorded'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card
            title="Up next"
            chip={upNextTotal > upNext.length ? `${upNextTotal} total` : null}
            action={<Link className="link" to="/student/tests">All tests <Icon name="arrowRight" className="size-4" /></Link>}
          >
            {upNext.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upNext.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                      <Icon name="documents" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900 dark:text-white" title={t.name}>{t.name}</p>
                      <p className="flex gap-3 text-xs text-slate-500">
                        {t.minutes && <span>{t.minutes} min</span>}
                        {t.questions > 0 && <span>{t.questions} questions</span>}
                      </p>
                    </div>
                    {t.in_progress ? <Badge tone="warn">In progress</Badge> : <Badge tone={t.urgent ? 'warn' : 'slate'}>{t.when}</Badge>}
                    {t.upcoming && !t.in_progress ? (
                      <span className="btn-outline btn-sm pointer-events-none opacity-60"><Icon name="lock" className="size-3.5" /> Not open</span>
                    ) : (
                      <Link className="btn btn-sm" to={`/student/exam/${t.id}`}>
                        <Icon name="play" className="size-3.5" /> {t.in_progress ? 'Resume' : 'Start'}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            ) : stats.available ? (
              <Empty icon="checkCircle">You&apos;ve taken every open test. Nice work!</Empty>
            ) : (
              <Empty icon="packages">
                No tests yet.{' '}
                {has('tests') && <Link className="link" to="/student/packages">Browse packages</Link>}
              </Empty>
            )}
          </Card>

          <Card title="Score trend" chip={trend.length ? `last ${trend.length} test${trend.length === 1 ? '' : 's'}` : null}>
            {trend.length ? <div className="pl-6"><ScoreChart points={trend} /></div> : <Empty icon="results">Your scores will show up here after your first test.</Empty>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Recent results" action={<Link className="link" to="/student/reports">View all <Icon name="arrowRight" className="size-4" /></Link>}>
            {recent.length ? (
              <ul className="-mx-2 space-y-1">
                {recent.map((r) => (
                  <li key={r.attempt_id}>
                    <Link className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-slate-50 dark:hover:bg-slate-800/50" to={`/student/results/${r.attempt_id}`}>
                      <span className={`grid size-11 shrink-0 place-items-center rounded-xl text-sm font-semibold tabular-nums ${r.passed ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400' : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400'}`}>
                        {r.pct}%
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{r.test_name}</span>
                        <span className="text-xs text-slate-500">
                          {r.passed ? 'Passed' : 'Below pass mark'}
                          {r.date ? ` · ${new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
                        </span>
                      </span>
                      <Icon name="chevronRight" className="size-4 text-slate-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon="results">No results yet.</Empty>
            )}
          </Card>

          <Card title="Shortcuts">
            <div className="grid grid-cols-3 gap-2">
              {SHORTCUTS.filter(([, , , m]) => !m || has(m)).map(([to, icon, label]) => (
                <Link key={to} to={to} className="flex flex-col items-center gap-1.5 rounded-xl p-3 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/50">
                  <span className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Icon name={icon} />
                  </span>
                  {label}
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
