import { Link } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { dashboard } from '../api'
import Icon from '../../components/Icon'
import { Badge, ErrorBox, Loading, PageHeader } from '../../components/Status'
import { ago, fmtMoney, fmtNum, plural } from '../../utils/format'

const compact = (n) => Number(n || 0).toLocaleString(undefined, { notation: Math.abs(n) >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 })
const shortDay = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '')

const LEVEL = {
  critical: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
  serious: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
}

function Kpi({ to, icon, tone, value, label, sub }) {
  return (
    <Link to={to} className="card flex gap-3 p-4 transition hover:border-indigo-200 hover:shadow-md dark:hover:border-indigo-500/30">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon name={icon} /></span>
      <span className="min-w-0">
        <span className="block text-xl font-semibold tabular-nums">{value}</span>
        <span className="block text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="block truncate text-xs text-slate-400" title={sub}>{sub}</span>
      </span>
    </Link>
  )
}

function Trend({ title, series }) {
  const max = Math.max(1, ...series.map((s) => s.n))
  const total = series.reduce((a, s) => a + s.n, 0)
  return (
    <div>
      <p className="mb-2 text-sm">
        <b className="text-lg tabular-nums">{fmtNum(total)}</b> {title}
        <span className="text-slate-400"> · {fmtNum(series.at(-1)?.n)} this week</span>
      </p>
      <div className="flex h-20 items-end gap-0.5" role="img" aria-label={`${title} per week`}>
        {series.map((s, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end">
            <div className={`w-full rounded-t ${s.n ? 'bg-indigo-500/80 group-hover:bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'}`} style={{ height: s.n ? `${Math.max(4, (s.n / max) * 100)}%` : '2px' }} />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white group-hover:block">
              {shortDay(s.week)}: <b>{fmtNum(s.n)}</b>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>{shortDay(series[0]?.week)}</span>
        <span>{shortDay(series.at(-1)?.week)}</span>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { data, error, loading, reload } = useApi(() => dashboard().then((r) => r.result))
  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const { kpis: k, attention, trends, modules, institutes, recent } = data
  const r = k.revenue_parts || {}
  const usedMods = modules.filter((m) => m.views_30d || m.actions_30d).length

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle={`Updated ${new Date(data.generated_at * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`}>
        <button className="btn-outline" onClick={reload}><Icon name="refresh" className="size-4" /> Refresh</button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi to="/superadmin/institutes" icon="building" tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10" value={fmtNum(k.institutes)} label="Institutes" sub={`${fmtNum(k.institutes_active)} active · ${fmtNum(k.institutes_trial)} on trial${k.institutes_new ? ` · +${fmtNum(k.institutes_new)} this month` : ''}`} />
        <Kpi to="/superadmin/students" icon="users" tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" value={fmtNum(k.students)} label="Students" sub={`${fmtNum(k.students_active)} active · +${fmtNum(k.students_new)} this month`} />
        <Kpi to="/superadmin/tests" icon="tests" tone="bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10" value={fmtNum(k.tests)} label="Tests" sub={`${fmtNum(k.tests_published)} published · ${fmtNum(k.tests - k.tests_published)} drafts`} />
        <Kpi to="/superadmin/questions" icon="help" tone="bg-violet-50 text-violet-600 dark:bg-violet-500/10" value={compact(k.questions)} label="Questions" sub={`+${fmtNum(k.questions_new)} this month · ${fmtNum(k.questions_no_answer)} without answer`} />
        <Kpi to="/superadmin/tests" icon="checkCircle" tone="bg-pink-50 text-pink-600 dark:bg-pink-500/10" value={fmtNum(k.attempts)} label="Tests taken" sub={`${fmtNum(k.attempts_30d)} in the last 30 days`} />
        <Kpi to="/superadmin/enquiry" icon="mail" tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10" value={fmtNum(k.enquiries)} label="Enquiries" sub={`${fmtNum(k.enquiries_new)} new · ${fmtNum(k.enquiries_platform)} for the platform`} />
        <Kpi to="/superadmin/support" icon="lifebuoy" tone="bg-orange-50 text-orange-600 dark:bg-orange-500/10" value={fmtNum(k.tickets_open)} label="Open tickets" sub={`${plural(k.tickets, 'ticket')} in total`} />
        <Kpi to="/superadmin/institutes" icon="trophy" tone="bg-green-50 text-green-700 dark:bg-green-500/10" value={fmtMoney(k.revenue)} label="Collected by institutes" sub={`Fees ${fmtMoney(r.fees)} · Invoices ${fmtMoney(r.invoices)} · Packages ${fmtMoney(r.packages)}`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="card">
          <h2 className="card-title mb-3">Needs attention</h2>
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><Icon name="checkCircle" className="size-5" /> Nothing needs your attention right now.</p>
          ) : (
            <ul className="space-y-1.5">
              {attention.map((a, i) => (
                <li key={i}>
                  <Link to={a.href || '/superadmin/dashboard'} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${LEVEL[a.level] || LEVEL.info}`}>
                    <Icon name="alert" className="size-4 shrink-0" />
                    <span className="flex-1"><b>{fmtNum(a.count)}</b> {a.text}</span>
                    <Icon name="chevronRight" className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card lg:col-span-2">
          <h2 className="card-title mb-4">Weekly trends</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Trend title="new students" series={trends.students} />
            <Trend title="tests taken" series={trends.attempts} />
            <Trend title="enquiries" series={trends.enquiries} />
            <Trend title="questions added" series={trends.questions} />
          </div>
        </section>
      </div>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="card-title">Modules</h2>
          <span className="text-sm text-slate-500">{usedMods} of {modules.length} used in the last 30 days</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((m) => {
            const pct = k.institutes ? Math.round((m.enabled / k.institutes) * 100) : 0
            const on = m.views_30d || m.actions_30d
            return (
              <div key={m.key || m.label} className="card p-4">
                <p className="font-semibold">{m.label}</p>
                <p className="line-clamp-1 text-xs text-slate-500" title={m.description}>{m.description}</p>
                <p className="mt-3 text-xs text-slate-500">Enabled at <b className="text-slate-800 dark:text-slate-200">{fmtNum(m.enabled)}</b> of {fmtNum(k.institutes)} institutes</p>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} /></div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                  {m.content.length ? (
                    m.content.map((c) => (
                      <span key={c.label} className="text-xs text-slate-500">
                        <b className="text-sm text-slate-800 dark:text-slate-200">{c.label.endsWith('₹') ? fmtMoney(c.value) : compact(c.value)}</b> {c.label.replace(' ₹', '')}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">Conversations are kept in Firebase</span>
                  )}
                </div>
                <p className={`mt-3 flex items-center gap-1.5 text-xs ${on ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}>
                  <span className={`size-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  {on
                    ? `${plural(m.views_30d, 'page view')} · ${plural(m.actions_30d, 'change')} · ${plural(m.institutes_30d, 'institute')}`
                    : m.last_used_at
                      ? `Last used ${ago(m.last_used_at)}`
                      : 'Not used in the last 30 days'}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="card overflow-hidden p-0">
        <div className="flex items-baseline justify-between px-5 py-4">
          <h2 className="card-title">Institutes</h2>
          <span className="text-sm text-slate-500">{institutes.filter((i) => i.students).length} of {institutes.length} have students</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {['Institute', 'Status', 'Modules', 'Students', 'Tests', 'Questions', 'Attempts', 'Last active', ''].map((h) => <th key={h} className="th">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {institutes.map((r) => (
                <tr key={r._id}>
                  <td className="td"><p className="font-medium text-slate-900 dark:text-white">{r.name}</p><p className="text-xs text-slate-400">{r.site_url || 'No site yet'}</p></td>
                  <td className="td">{!r.active ? <Badge>Inactive</Badge> : r.trial_days_left !== null ? <Badge tone="warn">Trial · {r.trial_days_left} d</Badge> : <Badge tone="ok">Active</Badge>}</td>
                  <td className="td tabular-nums">{fmtNum(r.modules)}</td>
                  {['students', 'tests', 'questions', 'attempts'].map((f) => <td key={f} className={`td tabular-nums ${r[f] ? '' : 'text-slate-300 dark:text-slate-600'}`}>{fmtNum(r[f])}</td>)}
                  <td className="td text-slate-500">{r.last_active_at ? ago(r.last_active_at) : 'No activity yet'}</td>
                  <td className="td">
                    <span className="flex gap-3">
                      <Link className="link" to={`/superadmin/students?institute_id=${r._id}`}>Students</Link>
                      <Link className="link" to={`/superadmin/tests?institute_id=${r._id}`}>Tests</Link>
                      <Link className="link" to={`/superadmin/questions?institute_id=${r._id}`}>Questions</Link>
                    </span>
                  </td>
                </tr>
              ))}
              {!institutes.length && <tr><td colSpan={9} className="td text-center text-slate-500">No institutes yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[
          ['Newest students', recent.students, 'No students yet.', (s) => [<><b className="block truncate">{s.name}</b><span className="text-xs text-slate-500">{s.institute || 'No institute'}</span></>, ago(s.at)]],
          ['Latest tests taken', recent.attempts, 'No tests taken yet.', (a) => [<><b className="block truncate">{a.student}</b><span className="text-xs text-slate-500">{a.test}</span></>, <><b>{fmtNum(a.score)} / {fmtNum(a.max_score)}</b><br />{ago(a.at)}</>]],
          ['Open tickets', recent.tickets, 'No open tickets.', (t) => [<Link to={`/superadmin/support/${t._id}`} className="hover:underline"><b className="block truncate">{t.subject || '(no subject)'}</b><span className="text-xs text-slate-500">{t.institute}{t.priority ? ` · ${t.priority} priority` : ''}</span></Link>, <>{(t.status || '').replace('_', ' ')}<br />{ago(t.at)}</>]],
        ].map(([title, rows, empty, fn]) => (
          <section key={title} className="card">
            <h2 className="card-title mb-2">{title}</h2>
            {rows.length ? (
              <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                {rows.map((row, i) => {
                  const [left, right] = fn(row)
                  return (
                    <li key={i} className="flex items-start justify-between gap-3 py-2.5">
                      <span className="min-w-0">{left}</span>
                      <span className="shrink-0 text-right text-xs text-slate-500">{right}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">{empty}</p>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
