import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { health as api } from '../api'
import Icon from '../../components/Icon'
import { PageHeader } from '../../components/Status'

const PILL = { ok: ['OK', 'bg-emerald-100 text-emerald-700'], warn: ['Warning', 'bg-amber-100 text-amber-800'], fail: ['Failed', 'bg-red-100 text-red-700'], skip: ['Skipped', 'bg-slate-100 text-slate-600'] }
const Pill = ({ s }) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${(PILL[s] || PILL.skip)[1]}`}>{(PILL[s] || [s])[0]}</span>
const yes = (v) => (v ? '✔' : '✘')
const Pre = ({ children }) => <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{children}</pre>

function Table({ rows, cols }) {
  return (
    <table className="w-full text-xs">
      <thead><tr>{cols.map((c) => <th key={c[0]} className="border-b border-slate-200 py-1.5 text-left font-semibold dark:border-slate-700">{c[1]}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c[0]} className="border-b border-slate-100 py-1.5 pr-3 dark:border-slate-800">{c[2] ? c[2](r) : String(r[c[0]] ?? '')}</td>)}</tr>)}</tbody>
    </table>
  )
}

function Details({ check }) {
  const d = check.details || []
  if (!d.length) return null
  switch (check.key) {
    case 'database':
      return <Table rows={d} cols={[['name', 'Collection'], ['count', 'Documents', (r) => (r.error ? <span className="text-red-600">{r.error}</span> : r.count)]]} />
    case 'modules':
      return d.map((r, i) => <div key={i}><b>{r.module}</b> — {r.error}<Pre>{r.traceback}</Pre></div>)
    case 'templates':
      return <Table rows={d} cols={[['template', 'Template'], ['error', 'Problem']]} />
    case 'environment':
      return <Table rows={d} cols={[['variable', 'Variable'], ['set', 'Set', (r) => yes(r.set)], ['has_default', 'Has default', (r) => yes(r.has_default)]]} />
    case 'storage':
      return <Table rows={d} cols={[['item', 'Item'], ['info', 'Status'], ['ok', 'OK', (r) => yes(r.ok)]]} />
    default:
      return d.map((r, i) => <Pre key={i}>{r.traceback || JSON.stringify(r, null, 2)}</Pre>)
  }
}

function Check({ status, title, msg, right, open, children }) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm">
        <Pill s={status} />
        <span className="font-medium">{title}</span>
        <span className="min-w-0 flex-1 truncate text-slate-500">{msg}</span>
        <span className="shrink-0 text-xs text-slate-400">{right}</span>
        <Icon name="chevronDown" className="size-4 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-4 py-3 text-sm dark:border-slate-800">{children}</div>
    </details>
  )
}

export default function Health() {
  const summary = useApi(() => api.summary().then((d) => d.results))
  const errors = useApi(() => api.errors().then((d) => d.results))
  const insts = useApi(() => api.institutes().then((d) => d.results || []).catch(() => []))
  const [institute, setInstitute] = useState('')
  const [routes, setRoutes] = useState(null)
  const [routeState, setRouteState] = useState('')
  const [onlyProblems, setOnlyProblems] = useState(true)
  const [errSearch, setErrSearch] = useState('')

  async function runRoutes() {
    setRouteState('running')
    setRoutes(null)
    try {
      const d = await api.routes(institute || undefined)
      setRoutes(d.results)
      setRouteState('')
    } catch (e) {
      setRouteState(`Route test failed: ${e.message}`)
    }
  }

  const s = summary.data
  const groups = (errors.data?.groups || []).filter((g) => !errSearch || [g.method, g.path, g.exception, g.location, (g.refs || []).join(' ')].join(' ').toLowerCase().includes(errSearch.toLowerCase()))
  const routeRows = routes ? routes.results.filter((r) => !onlyProblems || r.status === 'fail' || r.status === 'warn') : []

  return (
    <div className="space-y-8">
      <PageHeader title="System health" subtitle={s ? `Checked ${new Date(s.checked_at * 1000).toLocaleString()} · ${s.errors_24h} crash(es) logged in last 24h` : 'Checking…'}>
        <div className="flex items-center gap-3">
          <Pill s={summary.loading ? 'skip' : summary.error ? 'fail' : s.overall} />
          <button className="btn-outline" disabled={summary.loading} onClick={() => { summary.reload(); errors.reload() }}><Icon name="refresh" className="size-4" /> Re-run checks</button>
        </div>
      </PageHeader>

      <section className="space-y-2">
        {summary.error && <p className="text-sm text-red-600">Could not run health checks: {summary.error.message}</p>}
        {s?.checks.map((c) => (
          <Check key={c.key || c.name} status={c.status} title={c.name} msg={c.message} right={`${c.duration_ms} ms`} open={c.status === 'fail'}>
            <Details check={c} />
          </Check>
        ))}
      </section>

      <section>
        <h2 className="card-title mb-1">Route smoke test</h2>
        <p className="mb-3 text-sm text-slate-500">Opens every page and API as a real admin and student of the chosen institute.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          <select className="select" value={institute} onChange={(e) => setInstitute(e.target.value)} aria-label="Institute">
            <option value="">Latest institute</option>
            {(insts.data || []).map((i) => <option key={i._id} value={i._id}>{i.name || '(no name)'}{i.site_url ? ` — ${i.site_url}` : ''}</option>)}
          </select>
          <button className="btn" disabled={routeState === 'running'} onClick={runRoutes}>{routeState === 'running' ? 'Testing…' : 'Test routes'}</button>
          {routes && (
            <select className="select" value={onlyProblems ? 'problems' : 'all'} onChange={(e) => setOnlyProblems(e.target.value === 'problems')} aria-label="Show">
              <option value="problems">Problems only</option>
              <option value="all">All routes</option>
            </select>
          )}
        </div>
        {routeState === 'running' && <p className="text-sm text-slate-500">Testing routes… this can take up to a minute.</p>}
        {routeState && routeState !== 'running' && <p className="text-sm text-red-600">{routeState}</p>}
        {routes && (
          <>
            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <Pill s={routes.overall} /> {routes.counts.ok} ok · {routes.counts.fail} failed · {routes.counts.warn} warnings · {routes.counts.skip} skipped
              {routes.institute ? <> · as <b>{routes.institute.name}</b></> : ' · no institute found'}
              {!routes.student_available && ' · no student in this institute (student routes skipped)'}
            </p>
            {routeRows.length === 0 ? (
              <p className="text-sm text-emerald-700">No problems found. Every tested route responded correctly.</p>
            ) : (
              <div className="card overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead><tr>{['Status', 'Route', 'As', 'HTTP', 'Time', 'Message'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
                  <tbody>
                    {routeRows.map((r, i) => (
                      <tr key={i}>
                        <td className="td"><Pill s={r.status} /></td>
                        <td className="td font-mono text-xs">{r.path}</td>
                        <td className="td">{r.role || 'public'}</td>
                        <td className="td">{r.code ?? ''}</td>
                        <td className="td">{r.ms != null ? `${r.ms} ms` : ''}</td>
                        <td className="td whitespace-normal">{r.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h2 className="card-title">Crash log</h2>
          {errors.data && <span className="text-sm text-slate-500">({errors.data.total} total, {errors.data.last_24h} in last 24h)</span>}
          <input type="search" className="input ml-auto w-64" placeholder="Filter crashes" value={errSearch} onChange={(e) => setErrSearch(e.target.value)} aria-label="Filter crashes" />
        </div>
        {errors.error ? <p className="text-sm text-red-600">Could not read error log: {errors.error.message}</p> : !groups.length ? (
          <p className={`text-sm ${errors.data?.groups?.length ? 'text-slate-500' : 'text-emerald-700'}`}>{errors.data?.groups?.length ? 'No crashes match this filter.' : 'No crashes logged.'}</p>
        ) : (
          <div className="space-y-2">
            {groups.map((g, i) => (
              <Check key={i} status={g.recent ? 'fail' : 'warn'} title={<span className="font-mono">{g.method} {g.path}</span>} msg={g.exception} right={`×${g.count} · last ${g.last_seen}`}>
                {g.location && <p><b>Where:</b> <code>{g.location}</code></p>}
                <p><b>First seen:</b> {g.first_seen}</p>
                {g.refs?.length > 0 && <p><b>References:</b> {g.refs.map((x) => <code key={x} className="mr-1">{x}</code>)}</p>}
                <Pre>{g.traceback}</Pre>
              </Check>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
