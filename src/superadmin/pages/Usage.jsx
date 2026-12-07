import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { usage as api } from '../api'
import Icon from '../../components/Icon'
import { Badge, ErrorBox, Loading, PageHeader } from '../../components/Status'
import { fmtNum } from '../../utils/format'

function agoIso(iso) {
  if (!iso) return <span className="text-slate-400">Never</span>
  const d = new Date(iso)
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  const t = m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`
  return <span title={d.toLocaleString()}>{t}</span>
}
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

function Spark({ values, days }) {
  const max = Math.max(1, ...values)
  return (
    <div className="flex h-7 w-40 items-end gap-px" role="img" aria-label="Daily activity">
      {values.map((v, i) => (
        <span key={i} title={`${day(days[i])}: ${fmtNum(v)}`} className={`flex-1 rounded-sm ${v ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'}`} style={{ height: v ? `${Math.max(8, (v / max) * 100)}%` : '2px' }} />
      ))}
    </div>
  )
}

function ModuleDetail({ moduleKey, days, onClose }) {
  const { data, error, loading } = useApi(() => api.module(moduleKey, { days }).then((d) => d.results), [moduleKey, days])
  const unused = data ? data.rows.filter((r) => r.enabled && !r.requests).length : 0
  return (
    <section className="card mt-6 overflow-hidden p-0">
      <div className="flex items-center justify-between px-5 py-4">
        <h2 className="card-title">{data ? `${data.label} by institute${unused ? ` — ${unused} enabled but unused` : ''}` : 'Loading…'}</h2>
        <button className="btn-ghost" onClick={onClose} aria-label="Close"><Icon name="close" className="size-4" /></button>
      </div>
      {loading ? <p className="px-5 pb-5 text-sm text-slate-500">Loading…</p> : error ? <p className="px-5 pb-5 text-sm text-red-600">Failed to load institutes</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{['Institute', 'Enabled', 'Users', 'Active days', 'Views', 'Actions', 'Requests', 'Last used'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {!data.rows.length && <tr><td colSpan={8} className="td py-8 text-center text-slate-500">No institute has this module enabled or has used it.</td></tr>}
              {data.rows.map((r, i) => (
                <tr key={i}>
                  <td className="td">{r.name}{r.site_url && <span className="block text-xs text-slate-500">{r.site_url}</span>}</td>
                  <td className="td"><Badge tone={r.enabled ? 'ok' : 'slate'}>{r.enabled ? 'On' : 'Off'}</Badge> {r.enabled && !r.requests && <Badge>Not used</Badge>}</td>
                  {['users', 'active_days', 'views', 'actions'].map((k) => <td key={k} className="td tabular-nums">{fmtNum(r[k])}</td>)}
                  <td className="td tabular-nums text-slate-400">{fmtNum(r.requests)}</td>
                  <td className="td">{agoIso(r.last_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function Usage() {
  const [days, setDays] = useState('30')
  const [institute, setInstitute] = useState('')
  const [current, setCurrent] = useState(null)
  const insts = useApi(() => api.institutes().then((d) => d.results || []).catch(() => []))
  const { data, error, loading, reload } = useApi(() => api.summary({ days, institute_id: institute || undefined }).then((d) => d.results), [days, institute])

  return (
    <>
      <PageHeader title="Module usage" subtitle={data ? `${data.modules.filter((m) => m.requests).length} of ${data.modules.length} modules used${institute ? '' : ` · ${data.institute_count} institutes`}` : 'Which features institutes actually use'}>
        <div className="flex gap-2">
          <select className="select" value={institute} onChange={(e) => setInstitute(e.target.value)} aria-label="Institute">
            <option value="">All institutes</option>
            {(insts.data || []).map((i) => <option key={i._id} value={i._id}>{i.site_url ? `${i.name} (${i.site_url})` : i.name}</option>)}
          </select>
          <select className="select" value={days} onChange={(e) => setDays(e.target.value)} aria-label="Period">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>
      </PageHeader>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr>{['Module', institute ? 'Enabled' : 'Enabled at', 'Institutes', 'Users', 'Views', 'Actions', 'Requests', 'Last used', 'Daily'].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
              <tbody>
                {data.modules.map((m) => (
                  <tr key={m.key} className={`cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${current === m.key ? 'bg-indigo-50/60 dark:bg-indigo-500/10' : ''}`} onClick={() => setCurrent(m.key)}>
                    <td className="td font-medium text-slate-900 dark:text-white">{m.label}</td>
                    <td className="td">{institute ? <Badge tone={m.enabled ? 'ok' : 'slate'}>{m.enabled ? 'On' : 'Off'}</Badge> : <>{fmtNum(m.enabled)} <span className="text-slate-400">/ {fmtNum(data.institute_count)}</span></>}</td>
                    {['institutes', 'users', 'views', 'actions'].map((k) => <td key={k} className="td tabular-nums">{fmtNum(m[k])}</td>)}
                    <td className="td tabular-nums text-slate-400">{fmtNum(m.requests)}</td>
                    <td className="td">{agoIso(m.last_at)}</td>
                    <td className="td"><Spark values={m.daily} days={data.days} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {current && <ModuleDetail moduleKey={current} days={days} onClose={() => setCurrent(null)} />}
    </>
  )
}
