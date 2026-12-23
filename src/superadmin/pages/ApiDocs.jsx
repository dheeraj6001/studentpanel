import { useMemo, useState } from 'react'
import { apiDocs } from '../api'
import { useApi } from '../../api/useApi'
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'
import { fmtNum } from '../../utils/format'

const METHOD = {
  GET: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  POST: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  PUT: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  PATCH: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  DELETE: 'bg-red-50 text-red-700 ring-red-600/20',
}

function Params({ title, items }) {
  if (!items?.length) return null
  return (
    <div>
      <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</p>
      <ul className="space-y-0.5 text-xs">
        {items.map((p) => (
          <li key={`${p.in || ''}${p.name}`} className="font-mono text-slate-700">
            {p.name}
            {p.required && <span className="text-red-500">*</span>}
            {p.in && <span className="ml-1 text-slate-400">({p.in})</span>}
            {p.type && <span className="ml-1 text-slate-400">: {p.type}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Endpoint({ e }) {
  const [open, setOpen] = useState(false)
  // A Pydantic body model is listed by its fields.
  const body = (e.body || []).flatMap((b) => (b.fields?.length ? b.fields : [b]))
  return (
    <li className="border-b border-slate-100 last:border-0">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
        <span className={`badge w-16 justify-center font-mono ${METHOD[e.method] || METHOD.GET}`}>{e.method}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-mono text-sm ${e.deprecated ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{e.path}</span>
          {e.summary && <span className="block truncate text-xs text-slate-500">{e.summary}</span>}
        </span>
        <span className="hidden shrink-0 gap-1.5 sm:flex">
          {e.module_label && <Badge tone="info">{e.module_label}</Badge>}
          <Badge tone={e.access === 'public' ? 'warn' : 'slate'}>{e.access_label || e.access}</Badge>
        </span>
      </button>
      {open && (
        <div className="grid gap-4 bg-slate-50/60 px-5 py-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-3">
            {e.description && <p className="text-sm whitespace-pre-line text-slate-600">{e.description}</p>}
            <p className="font-mono text-xs text-slate-400">
              {e.file}:{e.line} · {e.name}
            </p>
          </div>
          <Params title="Parameters" items={e.params} />
          <Params title={`Body${e.body_kind ? ` (${e.body_kind})` : ''}`} items={body} />
          {e.staff && (
            <div>
              <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Staff permission</p>
              <p className="text-xs text-slate-700">{[].concat(e.staff.read || e.staff.write || []).join(', ') || '—'} <span className="text-slate-400">({e.staff.rule})</span></p>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

export default function ApiDocs() {
  const { data, error, loading, reload } = useApi(apiDocs)
  const [q, setQ] = useState('')
  const [area, setArea] = useState('superadmin')
  const [method, setMethod] = useState('')

  const groups = useMemo(() => {
    if (!data) return []
    const needle = q.trim().toLowerCase()
    const hits = data.endpoints.filter(
      (e) =>
        (!area || e.area === area) &&
        (!method || e.method === method) &&
        (!needle || `${e.path} ${e.summary} ${e.name} ${e.module_label || ''}`.toLowerCase().includes(needle)),
    )
    const by = new Map()
    for (const e of hits) by.set(e.group, [...(by.get(e.group) || []), e])
    return [...by.entries()]
  }, [data, q, area, method])

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const shown = groups.reduce((a, [, list]) => a + list.length, 0)
  const areas = data.areas || {}

  return (
    <div>
      <PageHeader title="API docs" subtitle={`${fmtNum(shown)} of ${fmtNum(data.endpoints.length)} endpoints`} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <input className="input sm:max-w-sm" placeholder="Search path, name or module…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">All areas</option>
          {Object.entries(areas).map(([k, label]) => (
            <option key={k} value={k}>{typeof label === 'string' ? label : k}</option>
          ))}
        </select>
        <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">All methods</option>
          {Object.keys(METHOD).map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      {groups.length ? (
        <div className="space-y-4">
          {groups.map(([group, list]) => (
            <section key={group} className="card overflow-hidden p-0">
              <h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">
                {group} <span className="font-normal text-slate-400">· {list.length}</span>
              </h2>
              <ul>{list.map((e) => <Endpoint key={e.id} e={e} />)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <Empty>No endpoint matches these filters.</Empty>
      )}
    </div>
  )
}
