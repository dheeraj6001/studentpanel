import { useMemo, useState } from 'react'
import { dbSchema, dbSchemaMarkdown } from '../api'
import { useApi } from '../../api/useApi'
import Icon from '../../components/Icon'
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'
import { useToast } from '../../components/Toast'
import { fmtNum } from '../../utils/format'

// Everything here comes from GET /api/superadmin/db-schema (apibackend
// DbSchemaSuperAdminService); descriptions are edited in
// apibackend/docs/database_descriptions.json. The copied / downloaded text is
// the server's Markdown, the same as apibackend/docs/DATABASE.md.

const TYPE_TONE = {
  string: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  int: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  long: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  double: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  decimal: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  bool: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  date: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  objectId: 'bg-pink-50 text-pink-700 ring-pink-600/20',
  object: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  array: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  null: 'bg-slate-50 text-slate-400 ring-slate-400/20',
}

const anchor = (name) => `col-${name}`
const pctOf = (f, sampled) => {
  const p = sampled ? Math.round((f.present / sampled) * 100) : 0
  return f.present && p === 0 ? '<1' : p
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Older browsers / blocked clipboard API: copy through a hidden textarea.
    const ta = Object.assign(document.createElement('textarea'), { value: text })
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

// text: a string, or a function returning one (or a promise of one).
function CopyButton({ text, label = 'Copy', done = 'Copied', className = 'btn-outline' }) {
  const toast = useToast()
  const [state, setState] = useState('idle')
  async function copy() {
    setState('busy')
    try {
      await copyText(await (typeof text === 'function' ? text() : text))
      setState('done')
      toast(done)
      setTimeout(() => setState('idle'), 1800)
    } catch (e) {
      setState('idle')
      toast(e.message, 'bad')
    }
  }
  return (
    <button type="button" className={className} onClick={copy} disabled={state === 'busy'}>
      <Icon name={state === 'done' ? 'check' : 'copy'} className="size-4" />
      {state === 'busy' ? 'Copying…' : state === 'done' ? 'Copied' : label}
    </button>
  )
}

function DownloadButton({ sample }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function download() {
    setBusy(true)
    try {
      const text = await dbSchemaMarkdown({ sample })
      const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: 'DATABASE.md' })
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast(e.message, 'bad')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" className="btn-outline" onClick={download} disabled={busy}>
      <Icon name="download" className="size-4" /> {busy ? 'Preparing…' : 'DATABASE.md'}
    </button>
  )
}

function TypeBadge({ type, n, total }) {
  return (
    <span className={`badge font-mono ${TYPE_TONE[type] || TYPE_TONE.object}`} title={`${fmtNum(n)} value(s)`}>
      {type}
      {total > 1 && <span className="opacity-60">×{fmtNum(n)}</span>}
    </span>
  )
}

function RefLink({ name, onJump, children }) {
  return (
    <button type="button" onClick={() => onJump(name)} className="font-mono text-blue-600 hover:underline">
      {children || name}
    </button>
  )
}

function FieldRow({ f, sampled, note, onJump }) {
  const depth = (f.path.match(/\.|\[\]/g) || []).length
  const leaf = f.path.split(/\.(?![^[]*\])/).pop()
  const pct = pctOf(f, sampled)
  const num = pct === '<1' ? 1 : pct
  const kinds = Object.entries(f.types)
  return (
    <tr className="align-top hover:bg-slate-50/70">
      <td className="px-4 py-2 font-mono text-[13px] whitespace-nowrap text-slate-800">
        <span style={{ paddingLeft: `${depth * 16}px` }} title={f.path}>
          {depth > 0 && <span className="mr-1 text-slate-300">└</span>}
          {leaf}
        </span>
      </td>
      <td className="px-4 py-2">
        <span className="flex flex-wrap gap-1">
          {kinds.map(([t, n]) => <TypeBadge key={t} type={t} n={n} total={kinds.length} />)}
        </span>
      </td>
      <td className="w-40 px-4 py-2">
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${num === 100 ? 'bg-emerald-500' : num >= 50 ? 'bg-blue-500' : 'bg-amber-400'}`} style={{ width: `${num}%` }} />
          </div>
          <span className="w-9 text-right text-xs text-slate-500 tabular-nums">{pct}%</span>
        </div>
      </td>
      <td className="px-4 py-2 text-[13px] whitespace-nowrap">
        {f.ref && (
          <span title={`${Math.round(f.ref.match * 100)}% of sampled values are _ids there`}>
            → <RefLink name={f.ref.collection} onJump={onJump} />
          </span>
        )}
      </td>
      <td className="min-w-64 px-4 py-2 text-[13px] text-slate-600">{note}</td>
    </tr>
  )
}

function Example({ example, name }) {
  const [show, setShow] = useState(false)
  const json = JSON.stringify(example, null, 2)
  return (
    <div className="border-t border-slate-100">
      <div className="flex items-center justify-between gap-3 px-5 py-2.5">
        <button type="button" onClick={() => setShow(!show)} className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900">
          <Icon name="chevronRight" className={`size-4 text-slate-400 transition ${show ? 'rotate-90' : ''}`} />
          Example document
          <span className="font-normal text-slate-400">· secrets and personal details hidden</span>
        </button>
        {show && <CopyButton text={json} label="Copy JSON" done={`${name} example copied`} className="btn-ghost btn-sm" />}
      </div>
      {show && <pre className="max-h-96 overflow-auto bg-slate-950 px-5 py-4 font-mono text-xs leading-relaxed text-slate-100">{json}</pre>}
    </div>
  )
}

function Collection({ c, sample, open, onToggle, fieldQuery, onJump }) {
  const fields = fieldQuery ? c.fields.filter((f) => f.path.toLowerCase().includes(fieldQuery)) : c.fields
  const topLevel = c.fields.filter((f) => !/\.|\[\]/.test(f.path)).length
  const refs = c.fields.filter((f) => f.ref)
  const notes = c.field_descriptions || {}
  return (
    <section id={anchor(c.name)} className="card scroll-mt-20 overflow-hidden p-0">
      <button onClick={onToggle} className="flex w-full items-start gap-4 px-5 py-4 text-left hover:bg-slate-50">
        <span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ${c.code_refs.length ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
          <Icon name="database" className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono font-semibold text-slate-900">{c.name}</span>
          {c.description && <span className="mt-0.5 line-clamp-2 block text-sm text-slate-600">{c.description}</span>}
          <span className="mt-1 block text-xs text-slate-400">
            {fmtNum(topLevel)} fields · {fmtNum(c.indexes.length)} index{c.indexes.length === 1 ? '' : 'es'}
            {refs.length > 0 && ` · points to ${[...new Set(refs.map((f) => f.ref.collection))].join(', ')}`}
            {c.code_refs.length ? ` · used by ${c.code_refs.length} backend file${c.code_refs.length === 1 ? '' : 's'}` : ' · not used by apibackend'}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-lg font-semibold text-slate-900 tabular-nums">{c.count == null ? '—' : fmtNum(c.count)}</span>
          <span className="block text-xs text-slate-400">documents</span>
        </span>
        <Icon name="chevronDown" className={`mt-2 size-5 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="border-t border-slate-100">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-2">
            <span className="text-xs text-slate-500">
              {c.referenced_by.length > 0 ? (
                <>
                  Referenced by{' '}
                  {c.referenced_by.map((r, i) => (
                    <span key={`${r.collection}.${r.field}`}>
                      {i > 0 && ', '}
                      <RefLink name={r.collection} onJump={onJump}>{`${r.collection}.${r.field}`}</RefLink>
                    </span>
                  ))}
                </>
              ) : (
                'No other collection points here.'
              )}
            </span>
            <CopyButton text={() => dbSchemaMarkdown({ sample, collection: c.name })} label="Copy" done={`${c.name} copied`} className="btn-ghost btn-sm shrink-0" />
          </div>

          {c.description && <p className="border-b border-slate-100 px-5 py-3 text-sm text-slate-700">{c.description}</p>}
          {c.error && <p className="bg-red-50 px-5 py-2 text-sm text-red-700">Couldn&apos;t sample: {c.error}</p>}

          {c.indexes.length > 0 && (
            <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-3">
              <span className="mr-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Indexes</span>
              {c.indexes.map((ix) => (
                <span key={ix.name} className="rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 ring-1 ring-slate-200" title={ix.name}>
                  {ix.keys.map(([k, d]) => `${k}${d === -1 ? ' ↓' : d === 1 ? '' : ` (${d})`}`).join(', ')}
                  {ix.unique && <span className="ml-1.5 font-sans font-semibold text-pink-600">unique</span>}
                  {ix.sparse && <span className="ml-1.5 font-sans text-slate-400">sparse</span>}
                  {ix.ttl_seconds != null && <span className="ml-1.5 font-sans text-amber-600">expires {fmtNum(ix.ttl_seconds)}s</span>}
                </span>
              ))}
            </div>
          )}

          {c.sampled === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500">No documents yet, so there are no fields to show.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Field</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5" title={`Share of the ${c.sampled} sampled documents that have this field`}>Present</th>
                    <th className="px-4 py-2.5" title="The field holds _ids of documents in that collection (checked against the data)">Points to</th>
                    <th className="px-4 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fields.map((f) => <FieldRow key={f.path} f={f} sampled={c.sampled} note={notes[f.path]} onJump={onJump} />)}
                  {!fields.length && <tr><td colSpan={5} className="px-4 py-4 text-center text-slate-400">No field matches.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {c.example && <Example example={c.example} name={c.name} />}

          <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">
            From {fmtNum(c.sampled)} random document{c.sampled === 1 ? '' : 's'}
            {c.fields_truncated && ' · only the first fields are shown'}
            {c.code_refs.length > 0 && <> · used in <span className="font-mono">{c.code_refs.join(', ')}</span></>}
          </p>
        </div>
      )}
    </section>
  )
}

export default function DbSchema() {
  const [sample, setSample] = useState(200)
  const [fresh, setFresh] = useState(0)
  const { data, error, loading, reload } = useApi(() => dbSchema({ sample, fresh: fresh > 0 }), [sample, fresh])
  const [q, setQ] = useState('')
  const [hideEmpty, setHideEmpty] = useState(false)
  const [open, setOpen] = useState(() => new Set())

  const needle = q.trim().toLowerCase()
  const list = useMemo(() => {
    if (!data) return []
    return data.collections.filter(
      (c) =>
        (!hideEmpty || c.count) &&
        (!needle ||
          c.name.toLowerCase().includes(needle) ||
          (c.description || '').toLowerCase().includes(needle) ||
          c.fields.some((f) => f.path.toLowerCase().includes(needle))),
    )
  }, [data, needle, hideEmpty])

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorBox error={error} onRetry={reload} />

  const toggle = (name) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(name)) n.delete(name)
      else n.add(name)
      return n
    })
  const jump = (name) => {
    setQ('')
    setHideEmpty(false)
    setOpen((s) => new Set(s).add(name))
    setTimeout(() => document.getElementById(anchor(name))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const totalDocs = data.collections.reduce((a, c) => a + (c.count || 0), 0)
  // A search by field name opens the matching collections and filters their fields.
  const fieldQuery = needle && list.some((c) => !c.name.toLowerCase().includes(needle) && !(c.description || '').toLowerCase().includes(needle)) ? needle : ''
  const groups = data.groups.map((g) => [g, list.filter((c) => c.group === g)]).filter(([, cs]) => cs.length)

  return (
    <div>
      <PageHeader
        title="Database"
        subtitle={`${data.database} · ${fmtNum(data.collections.length)} collections · ${fmtNum(totalDocs)} documents · fields read from up to ${fmtNum(data.sample)} random documents each`}
      >
        <CopyButton text={() => dbSchemaMarkdown({ sample })} label="Copy structure" done="Whole database structure copied (Markdown)" />
        <DownloadButton sample={sample} />
        <button className="btn-outline" onClick={() => setFresh((n) => n + 1)} disabled={loading} title="Read the data again (otherwise kept for 5 minutes)">
          <Icon name="refresh" className={`size-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </PageHeader>

      <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-sm text-slate-700">
        <b>How to read this.</b> MongoDB keeps no fixed schema, so fields are read from sampled documents. <code className="text-[13px]">a.b</code> is a
        field inside an object, <code className="text-[13px]">a[]</code> the items of an array. <b>Present</b> is how often a field is there.{' '}
        <b>Points to</b> means the field holds another collection&apos;s <code className="text-[13px]">_id</code>, checked against the data.{' '}
        <code className="text-[13px]">created_by</code> is almost always the owning institute. Descriptions live in{' '}
        <code className="text-[13px]">apibackend/docs/database_descriptions.json</code>; the full document is{' '}
        <code className="text-[13px]">apibackend/docs/DATABASE.md</code>.
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input className="input sm:max-w-sm" placeholder="Search collection, description or field…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" value={sample} onChange={(e) => setSample(Number(e.target.value))} title="Documents sampled per collection">
          {[50, 200, 500, 1000].map((n) => <option key={n} value={n}>Sample {n}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="size-4 rounded border-slate-300" />
          Hide empty collections
        </label>
        <span className="flex gap-2 sm:ml-auto">
          <button className="btn-ghost" onClick={() => setOpen(new Set(list.map((c) => c.name)))}>Expand all</button>
          <button className="btn-ghost" onClick={() => setOpen(new Set())}>Collapse all</button>
        </span>
      </div>

      {groups.length ? (
        <div className="space-y-8">
          {groups.map(([g, cs]) => (
            <div key={g}>
              <h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold tracking-wide text-slate-500 uppercase">
                {g} <span className="font-normal normal-case text-slate-400">· {cs.length}</span>
              </h2>
              <div className="space-y-3">
                {cs.map((c) => (
                  <Collection
                    key={c.name}
                    c={c}
                    sample={sample}
                    open={open.has(c.name) || !!fieldQuery}
                    onToggle={() => toggle(c.name)}
                    fieldQuery={fieldQuery}
                    onJump={jump}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty>No collection matches.</Empty>
      )}

      {data.missing.length > 0 && !needle && (
        <section className="card mt-8">
          <h2 className="card-title mb-1">Named in code, not in the database yet</h2>
          <p className="mb-3 text-sm text-slate-500">MongoDB creates these on their first write.</p>
          <div className="flex flex-wrap gap-2">
            {data.missing.map((m) => (
              <span key={m.name} title={m.code_refs.join('\n')}><Badge>{m.name}</Badge></span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
