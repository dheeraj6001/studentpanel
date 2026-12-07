import { useCallback, useEffect, useState } from 'react'
import { useListState } from '../useListState'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { institutes as api } from '../api'
import Drawer, { DL, Section } from '../../components/Drawer'
import { SearchInput, StatButton } from '../../components/Filters'
import Icon from '../../components/Icon'
import ListFooter from '../../components/ListFooter'
import Modal from '../../components/Modal'
import { Badge, Notice, PageHeader } from '../../components/Status'
import Switch from '../../components/Switch'
import { useToast } from '../../components/Toast'
import { ago, colorFor, fmtDay, fmtNum, plural, toDate } from '../../utils/format'

const nameOf = (r) => r.site_title || r.name || [r.firstname, r.lastname].filter(Boolean).join(' ') || r.site_url || 'Untitled'
const ownerOf = (r) => [r.firstname, r.lastname].filter(Boolean).join(' ') || r.name || ''
const isActive = (r) => !['0', 'false', 'inactive'].includes(String(r.status ?? 1).toLowerCase())
const siteHref = (u) => {
  const h = String(u || '').trim()
  return h ? (/^https?:\/\//i.test(h) ? h : `http://${h}`) : ''
}
const safeLogo = (u) => (typeof u === 'string' && /^(\/static\/|https:\/\/)/.test(u) ? u : '')
const trialLeft = (r) => {
  const d = toDate(r.trial_ends_at)
  return d ? Math.max(0, Math.ceil((d - Date.now()) / 864e5)) : 0
}
const isoDay = (d) => (d ? d.toISOString().slice(0, 10) : '')
const initials = (n) => (String(n).trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('') || '?').toUpperCase()

function Logo({ r, size = 'size-10' }) {
  const logo = safeLogo(r.logo)
  const n = nameOf(r)
  return logo ? (
    <span className={`${size} shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-slate-200`}><img src={logo} alt="" className="size-full object-contain" loading="lazy" /></span>
  ) : (
    <span className={`grid ${size} shrink-0 place-items-center rounded-xl text-sm font-semibold text-white`} style={{ background: colorFor(n) }}>{initials(n)}</span>
  )
}

const FIELDS = ['site_title', 'site_url', 'city', 'address', 'firstname', 'lastname', 'email', 'mobile']
const MOD_STATES = [
  ['on', 'On'],
  ['locked', 'Locked'],
  ['hidden', 'Hidden'],
]

function InstituteForm({ initial, editing, meta, onSaved, onCancel }) {
  const [form, setForm] = useState(() => {
    const f = Object.fromEntries(FIELDS.map((k) => [k, initial[k] || '']))
    if (!initial.firstname && initial.name) f.firstname = initial.name
    if (!initial.site_title && initial.name) f.site_title = initial.name
    return {
      ...f,
      password: '',
      theme: initial.theme || '',
      active: editing ? isActive(initial) : true,
      shared_question_bank: editing && initial.shared_question_bank === true,
      trial: editing ? isoDay(toDate(initial.trial_ends_at)) : isoDay(new Date(Date.now() + meta.trialDays * 864e5)),
    }
  })
  const [mods, setMods] = useState(() => {
    const on = editing ? (Array.isArray(initial.modules) ? initial.modules : meta.modules.map((m) => m.key)) : meta.defaults
    const hidden = (editing && initial.hidden_modules) || []
    return Object.fromEntries(meta.modules.map((m) => [m.key, hidden.includes(m.key) ? 'hidden' : on.includes(m.key) ? 'on' : 'locked']))
  })
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const trialEnd = form.trial ? new Date(`${form.trial}T23:59:59Z`) : null
  const onCount = Object.values(mods).filter((v) => v === 'on').length
  const hiddenCount = Object.values(mods).filter((v) => v === 'hidden').length

  async function submit(e) {
    e.preventDefault()
    setError('')
    const payload = Object.fromEntries(FIELDS.map((k) => [k, form[k].trim()]))
    if (form.password.trim()) payload.password = form.password.trim()
    payload.theme = form.theme
    payload.status = form.active ? 1 : 0
    payload.shared_question_bank = form.shared_question_bank
    if (meta.modules.length) {
      payload.modules = Object.keys(mods).filter((k) => mods[k] === 'on')
      payload.hidden_modules = Object.keys(mods).filter((k) => mods[k] === 'hidden')
    }
    payload.trial_ends_at = form.trial
    setBusy(true)
    try {
      if (editing) await api.update(initial._id, payload)
      else await api.create(payload)
      onSaved(editing ? 'Changes saved' : 'Institute created')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const input = (k, label, props = {}) => (
    <label className="field">
      <span>{label}{props.required && <span className="text-red-500"> *</span>}</span>
      <input className="input" value={form[k]} onChange={set(k)} {...props} />
    </label>
  )

  return (
    <form id="institute-form" onSubmit={submit} className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <Section>Institute</Section>
      {input('site_title', 'Institute name', { required: true, maxLength: 120 })}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {input('site_url', 'Site URL', { required: true, placeholder: 'school.example.com' })}
        <label className="field">
          Website theme
          <select className="select" value={form.theme} onChange={set('theme')}>
            <option value="">Default</option>
            {meta.themes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        {input('city', 'City')}
        {input('address', 'Address')}
      </div>

      <Section>Owner login</Section>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {input('firstname', 'First name', { required: true })}
        {input('lastname', 'Last name')}
        {input('email', 'Email', { required: true, type: 'email' })}
        {input('mobile', 'Mobile', { inputMode: 'tel' })}
      </div>
      <label className="field">
        <span>{editing ? 'New password' : <>Password <span className="text-red-500">*</span></>}</span>
        <span className="relative">
          <input className="input pr-10" type={showPw ? 'text' : 'password'} value={form.password} onChange={set('password')} required={!editing} minLength={editing && !form.password ? undefined : 6} autoComplete="new-password" />
          <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-400" onClick={() => setShowPw(!showPw)} aria-label="Show password"><Icon name="eye" className="size-4" /></button>
        </span>
        <span className="text-xs font-normal text-slate-500">{editing ? 'Leave blank to keep the current password' : 'At least 6 characters'}</span>
      </label>
      <div className="flex flex-wrap gap-6">
        <Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" onLabel="Active" offLabel="Inactive" />
        <Switch checked={form.shared_question_bank} onChange={(v) => setForm({ ...form, shared_question_bank: v })} label="Shared question bank" onLabel="Uses shared question bank" offLabel="No shared question bank" />
      </div>

      {meta.modules.length > 0 && (
        <>
          <div className="flex items-baseline justify-between">
            <Section>Modules</Section>
            <span className="text-xs text-slate-500">{onCount} of {meta.modules.length} on{hiddenCount ? ` · ${hiddenCount} hidden` : ''}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Set all:</span>
            {MOD_STATES.map(([v, l]) => (
              <button key={v} type="button" className="btn-ghost btn-sm" onClick={() => setMods(Object.fromEntries(meta.modules.map((m) => [m.key, v])))}>{l}</button>
            ))}
          </div>
          <label className="field">
            Free trial ends
            <span className="flex gap-2">
              <input type="date" className="input" value={form.trial} onChange={set('trial')} />
              <button type="button" className="btn-outline" onClick={() => setForm({ ...form, trial: '' })}>End trial</button>
            </span>
            <span className="text-xs font-normal text-slate-500">
              {trialEnd && trialEnd > new Date()
                ? 'Every module except hidden ones is unlocked until then. Afterwards only the modules set to On stay on.'
                : trialEnd
                  ? 'Trial has ended — only the modules set to On are on.'
                  : 'No trial — only the modules set to On are on.'}
            </span>
          </label>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
            {meta.modules.map((m) => (
              <li key={m.key} className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center ${mods[m.key] === 'hidden' ? 'opacity-60' : ''}`}>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm">{m.label}</b>
                  <span className="block text-xs text-slate-500">{m.description}</span>
                </span>
                <span className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800" role="radiogroup" aria-label={m.label}>
                  {MOD_STATES.map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={mods[m.key] === v}
                      onClick={() => setMods({ ...mods, [m.key]: v })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${mods[m.key] === v ? (v === 'on' ? 'bg-emerald-600 text-white' : v === 'hidden' ? 'bg-slate-600 text-white' : 'bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-white') : 'text-slate-500'}`}
                    >
                      {l}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="sticky -bottom-4 -mx-5 flex justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create institute'}</button>
      </div>
    </form>
  )
}

function Overview({ data, onEdit }) {
  const [o, setO] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.overview(data._id).then((r) => setO(r.result)).catch((e) => setError(e.message))
  }, [data._id])
  if (error) return <Notice tone="bad">{error}</Notice>
  if (!o) return <p className="text-sm text-slate-500">Loading…</p>
  const c = o.counts
  const on = o.modules.filter((m) => m.enabled)
  const left = trialLeft(data)
  const href = siteHref(data.site_url)
  const q = `?institute_id=${encodeURIComponent(data._id)}`
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {[
          [c.students, `Students · ${fmtNum(c.active_students)} active`],
          [c.tests, 'Tests'],
          [c.questions, 'Questions'],
          [c.attempts, 'Tests taken'],
          [c.leads, 'Enquiries'],
          [c.staff, 'Staff logins'],
          [c.ebooks, 'Books'],
          [c.blog_posts, 'Blog posts'],
          [c.certificates, 'Certificates'],
        ].map(([v, l]) => (
          <div key={l} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/50">
            <p className="text-lg font-semibold tabular-nums">{fmtNum(v)}</p>
            <p className="text-xs text-slate-500">{l}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link className="btn-outline btn-sm" to={`/superadmin/students${q}`}>Students</Link>
        <Link className="btn-outline btn-sm" to={`/superadmin/tests${q}`}>Tests</Link>
        <Link className="btn-outline btn-sm" to={`/superadmin/questions${q}`}>Questions</Link>
        {href && <a className="btn-outline btn-sm" href={href} target="_blank" rel="noopener noreferrer"><Icon name="external" className="size-3.5" /> Open site</a>}
        <button className="btn btn-sm ml-auto" onClick={onEdit}><Icon name="edit" className="size-3.5" /> Edit</button>
      </div>
      <Section>Account</Section>
      <DL
        rows={[
          ['Status', isActive(data) ? 'Active' : "Inactive — admins can't log in"],
          ['Plan', left ? `Free trial · ${plural(left, 'day')} left` : `${plural(on.length, 'module')} on`],
          ['Owner', ownerOf(data) || '—'],
          ['Email', data.email ? <a className="link" href={`mailto:${data.email}`}>{data.email}</a> : '—'],
          ['Mobile', data.mobile ? <a className="link" href={`tel:${data.mobile}`}>{data.mobile}</a> : '—'],
          ['Site', <>{href ? <a className="link" href={href} target="_blank" rel="noopener noreferrer">{data.site_url}</a> : 'Not set'} · {data.theme || 'default'} theme</>],
          (data.city || data.address) && ['Address', [data.address, data.city].filter(Boolean).join(', ')],
          ['Joined', fmtDay(data.created_at)],
          ['Last active', o.last_active_at ? ago(o.last_active_at) : 'No activity recorded yet'],
        ]}
      />
      <Section>Module use · last 30 days</Section>
      {on.length ? (
        <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {on.map((m) => (
            <li key={m.label} className="flex justify-between py-2">
              <span className={m.views || m.actions ? '' : 'text-slate-400'}>{m.label}</span>
              <span className="text-xs text-slate-500">{m.views || m.actions ? `${plural(m.views, 'view')} · ${plural(m.actions, 'change')}` : 'Not used'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No modules are on.</p>
      )}
      <Section>Newest students</Section>
      {o.recent_students.length ? (
        <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {o.recent_students.map((s, i) => (
            <li key={i} className="flex justify-between py-2"><span>{s.name}</span><span className="text-xs text-slate-500">{fmtDay(s.created_at)}</span></li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">No students yet.</p>
      )}
    </div>
  )
}

export default function Institutes() {
  const toast = useToast()
  const navigate = useNavigate()
  const { openAs } = useAuth()
  const L = useListState((q) => api.list({ ...q, institute: undefined }), { search: '', status: '', sort: 'newest' })
  const { filters, setFilter, list, page, size } = L
  const [stats, setStats] = useState(null)
  const [meta, setMeta] = useState({ modules: [], defaults: [], trialDays: 7, themes: [] })
  const [panel, setPanel] = useState(null) // { mode: 'overview' | 'edit' | 'new', data }
  const [deleting, setDeleting] = useState(null)
  const [confirmText, setConfirmText] = useState('')
  const [deactivating, setDeactivating] = useState(null)

  const loadStats = useCallback(() => {
    api
      .stats()
      .then((d) => {
        setStats(d.stats)
        setMeta((m) => (m.modules.length ? m : { modules: d.modules || [], defaults: d.default_modules || [], trialDays: d.trial_days || 7, themes: d.themes || [] }))
      })
      .catch(() => {})
  }, [])

  useEffect(loadStats, [loadStats])

  async function openPanel(id, mode) {
    try {
      const d = await api.get(id)
      setPanel({ mode, data: d.data || {} })
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  async function setStatus(r, active) {
    try {
      await api.setStatus(r._id, active)
      L.setRows((rows) => rows.map((x) => (x._id === r._id ? { ...x, status: active ? 1 : 0 } : x)))
      toast(active ? 'Institute activated' : 'Institute deactivated')
      loadStats()
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  async function openAdmin(r) {
    try {
      const d = await api.openAdmin(r._id)
      openAs('admin', d.token, d.user || { name: nameOf(r), email: r.email })
      navigate('/admin/dashboard')
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  async function doDelete() {
    try {
      await api.remove(deleting._id)
      toast('Institute deleted')
      setDeleting(null)
      L.afterRemove()
      loadStats()
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  const modChip = (r) => {
    const total = meta.modules.length
    if (!total) return null
    const left = trialLeft(r)
    if (left) return <Badge tone="warn">Trial · {left} day{left === 1 ? '' : 's'}</Badge>
    const hid = r.hidden_modules || []
    const mods = Array.isArray(r.modules) ? r.modules : meta.modules.map((m) => m.key)
    const on = mods.filter((k) => !hid.includes(k) && meta.modules.some((m) => m.key === k)).length
    return (
      <span className="flex items-center gap-2 text-xs tabular-nums text-slate-500">
        <span className="h-1.5 w-12 rounded-full bg-slate-100 dark:bg-slate-800"><span className="block h-full rounded-full bg-indigo-500" style={{ width: `${(on / total) * 100}%` }} /></span>
        {on} / {total}
      </span>
    )
  }

  const filtered = filters.search || filters.status
  return (
    <>
      <PageHeader title="Institutes" subtitle="Every institute on the platform">
        <button className="btn" onClick={() => setPanel({ mode: 'new', data: {} })}><Icon name="plus" className="size-4" /> Add institute</button>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatButton icon="building" value={stats && fmtNum(stats.total)} label="Institutes" active={!filters.status && !filters.search} onClick={() => setFilter('status', '')} />
        <StatButton icon="checkCircle" tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" value={stats && fmtNum(stats.active)} label="Active" active={filters.status === 'active'} onClick={() => setFilter('status', 'active')} />
        <StatButton icon="sparkles" tone="bg-amber-50 text-amber-600 dark:bg-amber-500/10" value={stats && fmtNum(stats.trial)} label="On free trial" active={filters.status === 'trial'} onClick={() => setFilter('status', 'trial')} />
        <StatButton icon="hourglass" tone="bg-orange-50 text-orange-600 dark:bg-orange-500/10" value={stats && fmtNum(stats.trial_ended)} label="Trial ended" active={filters.status === 'trial_ended'} onClick={() => setFilter('status', 'trial_ended')} />
        <StatButton icon="power" tone="bg-slate-100 text-slate-500 dark:bg-slate-800" value={stats && fmtNum(stats.inactive)} label="Inactive" active={filters.status === 'inactive'} onClick={() => setFilter('status', 'inactive')} />
        <StatButton icon="plus" tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10" value={stats && fmtNum(stats.new_this_month)} label="New this month" />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row dark:border-slate-800">
          <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search name, site or email" />
          <select className="select" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="trial">On free trial</option>
            <option value="trial_ended">Trial ended</option>
          </select>
          <select className="select sm:ml-auto" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {['Institute', 'Modules', 'Students', 'Tests', 'Questions', 'Attempts', 'Last active', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.loading ? (
                [0, 1, 2, 3].map((i) => <tr key={i}><td colSpan={9} className="td"><div className="h-5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" /></td></tr>)
              ) : list.error ? (
                <tr><td colSpan={9} className="td text-center text-red-600">{list.error}</td></tr>
              ) : list.rows.length === 0 ? (
                <tr><td colSpan={9} className="td py-10 text-center text-slate-500">{filtered ? 'No institutes match these filters.' : 'No institutes yet. Add the first one.'}</td></tr>
              ) : (
                list.rows.map((r) => {
                  const href = siteHref(r.site_url)
                  return (
                    <tr key={r._id} className="cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40" onClick={() => openPanel(r._id, 'overview')}>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <Logo r={r} />
                          <div className="min-w-0">
                            <p className="max-w-64 truncate font-medium text-slate-900 dark:text-white">{nameOf(r)}</p>
                            <p className="max-w-64 truncate text-xs text-slate-500">
                              {href ? <a className="hover:underline" href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{r.site_url}</a> : 'No site yet'} · {r.email || ownerOf(r)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="td"><button onClick={(e) => { e.stopPropagation(); openPanel(r._id, 'edit') }} title="Manage modules">{modChip(r)}</button></td>
                      {['total_students', 'total_tests', 'total_questions', 'total_attempts'].map((f) => <td key={f} className={`td tabular-nums ${r[f] ? '' : 'text-slate-300 dark:text-slate-600'}`}>{fmtNum(r[f])}</td>)}
                      <td className="td text-slate-500">{r.last_active_at ? ago(r.last_active_at) : 'No activity yet'}</td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        <Switch checked={isActive(r)} onChange={(v) => (v ? setStatus(r, true) : setDeactivating(r))} label="Active" onLabel="Active" offLabel="Inactive" />
                      </td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        <span className="flex gap-1">
                          <button className="btn-ghost" onClick={() => openAdmin(r)} title="Open admin panel" aria-label="Open admin panel"><Icon name="arrowRight" className="size-4" /></button>
                          <button className="btn-ghost" onClick={() => openPanel(r._id, 'edit')} title="Edit" aria-label="Edit"><Icon name="edit" className="size-4" /></button>
                          <button className="btn-ghost text-red-600" onClick={() => { setConfirmText(''); setDeleting(r) }} title="Delete" aria-label="Delete"><Icon name="trash" className="size-4" /></button>
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <ListFooter page={page} size={size} total={list.total} onPage={L.setPage} onSize={L.setSize} />
      </div>

      <Drawer
        open={!!panel}
        onClose={() => setPanel(null)}
        width="max-w-2xl"
        icon={panel?.data?._id ? <Logo r={panel.data} /> : <span className="grid size-10 place-items-center rounded-xl bg-indigo-500 text-white"><Icon name="building" /></span>}
        title={panel?.mode === 'new' ? 'Add institute' : panel && nameOf(panel.data)}
        subtitle={panel?.mode === 'new' ? 'Create a new institute account' : panel?.data?.site_url}
      >
        {panel && panel.mode !== 'new' && (
          <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="tablist">
            {[['overview', 'Overview'], ['edit', 'Details & modules']].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={panel.mode === k} onClick={() => setPanel({ ...panel, mode: k })} className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium ${panel.mode === k ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`}>{l}</button>
            ))}
          </div>
        )}
        {panel?.mode === 'overview' && <Overview data={panel.data} onEdit={() => setPanel({ ...panel, mode: 'edit' })} />}
        {(panel?.mode === 'edit' || panel?.mode === 'new') && (
          <InstituteForm
            key={panel.data._id || 'new'}
            initial={panel.data}
            editing={panel.mode === 'edit'}
            meta={meta}
            onCancel={() => setPanel(null)}
            onSaved={(msg) => {
              const wasNew = panel.mode === 'new'
              setPanel(null)
              toast(msg)
              if (wasNew) L.setPage(1)
              L.reload()
              loadStats()
            }}
          />
        )}
      </Drawer>

      <Modal
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        title="Deactivate institute?"
        size="sm"
        footer={
          <>
            <button className="btn-outline" onClick={() => setDeactivating(null)}>Cancel</button>
            <button className="btn-danger" onClick={() => { setStatus(deactivating, false); setDeactivating(null) }}>Deactivate</button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">{deactivating && nameOf(deactivating)}&apos;s admins won&apos;t be able to log in until you turn it back on.</p>
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete institute?"
        size="sm"
        footer={
          <>
            <button className="btn-outline" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="btn-danger" disabled={confirmText.trim().toLowerCase() !== String(deleting?.site_url || '').toLowerCase()} onClick={doDelete}>Delete</button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
          <b>{deleting && nameOf(deleting)}</b> will be deleted and its admins will no longer be able to log in. Type the site URL <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">{deleting?.site_url || '—'}</code> to confirm.
        </p>
        <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} aria-label="Site URL" autoFocus />
      </Modal>
    </>
  )
}
