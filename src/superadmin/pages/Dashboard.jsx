import { Link } from 'react-router-dom'
import { dashboard } from '../api'
import Icon from '../../components/Icon'
import { PageHeader } from '../../components/Status'
import { useApi } from '../../api/useApi'
import { ago, compact, fmtMoney, fmtNum, plural, shortDay } from '../../utils/format'

// Backend links already point at /superadmin/...; anything else is taken as relative to this panel.
const local = (href) => (!href ? '/superadmin/dashboard' : href.startsWith('/superadmin/') ? href : `/superadmin${href.startsWith('/') ? '' : '/'}${href}`)

const ATTENTION_ICON = {
  'fa-bug': 'bug',
  'fa-life-ring': 'lifebuoy',
  'fa-envelope-open-text': 'mail',
  'fa-hourglass-half': 'hourglass',
  'fa-calendar-xmark': 'calendar',
  'fa-calendar-day': 'calendar',
  'fa-circle-question': 'help',
  'fa-user-clock': 'user',
  'fa-file-circle-xmark': 'tests',
  'fa-building-circle-xmark': 'building',
}

const LEVEL = {
  critical: 'bg-red-50 text-red-600',
  serious: 'bg-orange-50 text-orange-600',
  warning: 'bg-amber-50 text-amber-600',
  info: 'bg-slate-100 text-slate-600',
}

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm'

function Kpi({ to, icon, tone, value, label, sub }) {
  return (
    <Link to={to} className={`${card} group flex gap-4 p-5 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md`}>
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon name={icon} className="size-6" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold tracking-tight tabular-nums text-slate-900">{value}</span>
        <span className="block text-sm font-medium text-slate-600">{label}</span>
        <span className="mt-0.5 block truncate text-xs text-slate-400" title={sub}>{sub}</span>
      </span>
    </Link>
  )
}

function Trend({ title, series }) {
  const max = Math.max(1, ...series.map((s) => s.n))
  const total = series.reduce((a, s) => a + s.n, 0)
  const mid = series[Math.floor(series.length / 2)]
  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">
        <b className="mr-1 text-lg tabular-nums text-slate-900">{fmtNum(total)}</b>
        {title}
        <span className="text-xs text-slate-400"> · {fmtNum(series.at(-1)?.n)} this week</span>
      </p>
      <div className="flex h-24 items-end gap-1" role="img" aria-label={`${title} per week`}>
        {series.map((s, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-md transition ${s.n ? 'bg-gradient-to-t from-violet-600 to-indigo-500 group-hover:from-violet-500 group-hover:to-indigo-400' : 'bg-slate-100'}`}
              style={{ height: s.n ? `${Math.max(6, (s.n / max) * 100)}%` : '3px' }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden -translate-x-1/2 rounded-md bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow-lg group-hover:block">
              Week of {shortDay(s.week)}: <b>{fmtNum(s.n)}</b>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
        <span>{shortDay(series[0]?.week)}</span>
        <span>{shortDay(mid?.week)}</span>
        <span>{shortDay(series.at(-1)?.week)}</span>
      </div>
    </div>
  )
}

function Status({ row }) {
  if (!row.active) return <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">Inactive</span>
  if (row.trial_days_left !== null)
    return <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">Trial · {row.trial_days_left}d</span>
  return <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">Active</span>
}

function SectionHead({ title, note, children }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 px-5 py-4">
      <h2 className="font-semibold text-slate-900">
        {title}
        {note && <span className="ml-2 text-xs font-normal text-slate-400">{note}</span>}
      </h2>
      {children}
    </div>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-9 w-40 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />)}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="h-80 rounded-2xl bg-slate-200/70 lg:col-span-2" />
        <div className="h-80 rounded-2xl bg-slate-200/70 lg:col-span-3" />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { data, error, loading, reload } = useApi(dashboard)

  if (!data && loading) return <Skeleton />
  if (!data && error)
    return (
      <div className={`${card} flex flex-col items-center gap-3 px-6 py-16 text-center`}>
        <span className="grid size-12 place-items-center rounded-full bg-red-50 text-red-600"><Icon name="alert" className="size-6" /></span>
        <p className="font-medium text-slate-900">Couldn't load the dashboard</p>
        <p className="text-sm text-slate-500">{error.message}</p>
        <button onClick={reload} className="mt-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Try again</button>
      </div>
    )

  const { kpis: k, attention, trends, modules, institutes, recent } = data
  const r = k.revenue_parts || {}
  const usedMods = modules.filter((m) => m.views_30d || m.actions_30d).length
  const updated = new Date(data.generated_at * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle={`Updated ${updated}`}>
        <button
          onClick={reload}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
        >
          <Icon name="refresh" className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </PageHeader>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi to="/superadmin/institutes" icon="building" tone="bg-indigo-50 text-indigo-600" value={fmtNum(k.institutes)} label="Institutes"
          sub={`${fmtNum(k.institutes_active)} active · ${fmtNum(k.institutes_trial)} on trial · +${fmtNum(k.institutes_new)} this month`} />
        <Kpi to="/superadmin/students" icon="users" tone="bg-emerald-50 text-emerald-600" value={fmtNum(k.students)} label="Students"
          sub={`${fmtNum(k.students_active)} active · +${fmtNum(k.students_new)} this month`} />
        <Kpi to="/superadmin/tests" icon="tests" tone="bg-cyan-50 text-cyan-600" value={fmtNum(k.tests)} label="Tests"
          sub={`${fmtNum(k.tests_published)} published · ${fmtNum(k.tests - k.tests_published)} drafts`} />
        <Kpi to="/superadmin/questions" icon="help" tone="bg-violet-50 text-violet-600" value={compact(k.questions)} label="Questions"
          sub={`+${fmtNum(k.questions_new)} this month · ${fmtNum(k.questions_no_answer)} without answer`} />
        <Kpi to="/superadmin/tests" icon="userCheck" tone="bg-pink-50 text-pink-600" value={fmtNum(k.attempts)} label="Tests taken"
          sub={`${fmtNum(k.attempts_30d)} in the last 30 days`} />
        <Kpi to="/superadmin/enquiry" icon="mail" tone="bg-amber-50 text-amber-600" value={fmtNum(k.enquiries)} label="Enquiries"
          sub={`${fmtNum(k.enquiries_new)} new · ${fmtNum(k.enquiries_platform)} for the platform`} />
        <Kpi to="/superadmin/support" icon="lifebuoy" tone="bg-orange-50 text-orange-600" value={fmtNum(k.tickets_open)} label="Open tickets"
          sub={`${plural(k.tickets, 'ticket')} in total`} />
        <Kpi to="/superadmin/institutes" icon="rupee" tone="bg-green-50 text-green-600" value={fmtMoney(k.revenue)} label="Collected by institutes"
          sub={`Fees ${fmtMoney(r.fees)} · Invoices ${fmtMoney(r.invoices)} · Packages ${fmtMoney(r.packages)}`} />
      </div>

      {/* Attention + activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className={`${card} lg:col-span-2`}>
          <SectionHead title="Needs attention" />
          {attention.length === 0 ? (
            <p className="flex items-center gap-2 px-5 py-6 text-sm text-emerald-700">
              <Icon name="checkCircle" className="size-5" /> Nothing needs your attention right now.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {attention.map((a, i) => (
                <li key={i}>
                  <Link to={local(a.href)} className="group flex items-center gap-3 px-5 py-3.5 text-sm text-slate-700 transition hover:bg-slate-50">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${LEVEL[a.level] || LEVEL.info}`}>
                      <Icon name={ATTENTION_ICON[a.icon] || 'alert'} className="size-4.5" />
                    </span>
                    <span className="flex-1"><b className="text-slate-900">{fmtNum(a.count)}</b> {a.text}</span>
                    <Icon name="chevronRight" className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} lg:col-span-3`}>
          <SectionHead title="Activity" note={`per week, last ${trends.students.length} weeks`} />
          <div className="grid grid-cols-1 gap-x-8 gap-y-6 p-5 sm:grid-cols-2">
            <Trend title="new students" series={trends.students} />
            <Trend title="tests taken" series={trends.attempts} />
            <Trend title="enquiries" series={trends.enquiries} />
            <Trend title="questions added" series={trends.questions} />
          </div>
        </section>
      </div>

      {/* Modules */}
      <section className={card}>
        <SectionHead title="Modules" note={`${usedMods} of ${modules.length} used in the last 30 days`}>
          <Link to="/superadmin/usage" className="flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700">
            Usage details <Icon name="arrowRight" className="size-4" />
          </Link>
        </SectionHead>
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((m) => {
            const pct = k.institutes ? Math.round((m.enabled / k.institutes) * 100) : 0
            const on = m.views_30d || m.actions_30d
            return (
              <div key={m.key} className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 hover:shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{m.label}</p>
                    <p className="truncate text-xs text-slate-500" title={m.description}>{m.description}</p>
                  </div>
                  <span className={`mt-1 size-2 shrink-0 rounded-full ${on ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-slate-300'}`} title={on ? 'Used in the last 30 days' : 'Idle'} />
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>Enabled at <b className="text-slate-800">{fmtNum(m.enabled)}</b> of {fmtNum(k.institutes)}</span>
                  <span className="tabular-nums">{pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                  {m.content.length ? (
                    m.content.map((c) => (
                      <span key={c.label} className="text-xs text-slate-500">
                        <b className="text-sm text-slate-800">{c.label.endsWith('₹') ? fmtMoney(c.value) : compact(c.value)}</b> {c.label.replace(' ₹', '')}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">Conversations are kept in Firebase</span>
                  )}
                </div>
                <p className={`mt-3 border-t border-slate-100 pt-3 text-xs ${on ? 'text-emerald-700' : 'text-slate-400'}`}>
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

      {/* Institutes */}
      <section className={`${card} overflow-hidden`}>
        <SectionHead title="Institutes" note={`${institutes.filter((i) => i.students).length} of ${institutes.length} have students`}>
          <Link to="/superadmin/institutes" className="flex items-center gap-1 text-sm font-medium text-violet-600 hover:text-violet-700">
            Manage <Icon name="arrowRight" className="size-4" />
          </Link>
        </SectionHead>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
              <tr>
                {['Institute', 'Status', 'Modules', 'Students', 'Tests', 'Questions', 'Attempts', 'Last active'].map((h) => (
                  <th key={h} className="px-5 py-3 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {institutes.map((row) => (
                <tr key={row._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-sm font-semibold text-indigo-600">
                        {(row.name || '?')[0].toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{row.name}</p>
                        <p className="truncate text-xs text-slate-400">{row.site_url || 'No site yet'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3"><Status row={row} /></td>
                  <td className="px-5 py-3 tabular-nums">{fmtNum(row.modules)}</td>
                  {['students', 'tests', 'questions', 'attempts'].map((f) => (
                    <td key={f} className={`px-5 py-3 tabular-nums ${row[f] ? 'text-slate-900' : 'text-slate-300'}`}>{fmtNum(row[f])}</td>
                  ))}
                  <td className="px-5 py-3 whitespace-nowrap text-slate-500">{row.last_active_at ? ago(row.last_active_at) : 'No activity yet'}</td>
                </tr>
              ))}
              {!institutes.length && (
                <tr><td colSpan={8} className="px-5 py-10 text-center text-slate-500">No institutes yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <RecentList title="Newest students" empty="No students yet." rows={recent.students}
          render={(s) => [s.name, s.institute || 'No institute', ago(s.at)]} />
        <RecentList title="Latest tests taken" empty="No tests taken yet." rows={recent.attempts}
          render={(a) => [a.student, a.test, <><b className="text-slate-700">{fmtNum(a.score)} / {fmtNum(a.max_score)}</b><br />{ago(a.at)}</>]} />
        <RecentList title="Open tickets" empty="No open tickets." rows={recent.tickets}
          link={(t) => `/superadmin/support/${t._id}`}
          render={(t) => [t.subject || '(no subject)', `${t.institute || ''}${t.priority ? ` · ${t.priority} priority` : ''}`, <><span className="capitalize">{(t.status || '').replace('_', ' ')}</span><br />{ago(t.at)}</>]} />
      </div>
    </div>
  )
}

function RecentList({ title, rows, empty, render, link }) {
  return (
    <section className={card}>
      <SectionHead title={title} />
      {rows.length ? (
        <ul className="divide-y divide-slate-100">
          {rows.map((row, i) => {
            const [main, sub, side] = render(row)
            const body = (
              <>
                <span className="min-w-0">
                  <b className="block truncate text-sm font-medium text-slate-900">{main}</b>
                  <span className="block truncate text-xs text-slate-500">{sub}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-slate-400">{side}</span>
              </>
            )
            return (
              <li key={i}>
                {link ? (
                  <Link to={link(row)} className="flex items-start justify-between gap-3 px-5 py-3 hover:bg-slate-50">{body}</Link>
                ) : (
                  <div className="flex items-start justify-between gap-3 px-5 py-3">{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-slate-500">{empty}</p>
      )}
    </section>
  )
}
