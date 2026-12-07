import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { profile as api } from '../api'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { Badge, ErrorBox, Loading, Notice, PageHeader } from '../../components/Status'

const RULES = [
  ['len', 'At least 8 characters', (p) => p.length >= 8],
  ['case', 'Upper and lower case letters', (p) => /[a-z]/.test(p) && /[A-Z]/.test(p)],
  ['num', 'A number', (p) => /\d/.test(p)],
  ['sym', 'A symbol', (p) => /[^A-Za-z0-9]/.test(p)],
]
const LEVEL = ['bg-red-600', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-700']

function PasswordField({ label, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false)
  return (
    <label className="field">
      {label}
      <span className="relative">
        <input className="input pr-10" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
        <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-400" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name="eye" className="size-4" /></button>
      </span>
    </label>
  )
}

export default function Profile() {
  const { updateToken } = useAuth()
  const [p, setP] = useState(null)
  const [loadErr, setLoadErr] = useState(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState(false)
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwMsg, setPwMsg] = useState(null)
  const [pwBusy, setPwBusy] = useState(false)

  const show = (prof) => {
    setP(prof)
    setName(prof.name || '')
    setEmail(prof.email || '')
  }
  useEffect(() => {
    api.get().then((d) => show(d.profile)).catch(setLoadErr)
  }, [])

  if (loadErr) return <ErrorBox error={loadErr} />
  if (!p) return <Loading />

  const dirty = name.trim() !== (p.name || '') || email.trim().toLowerCase() !== (p.email || '').toLowerCase()
  const changed = p.password_changed_at ? new Date(p.password_changed_at) : null
  const met = RULES.filter(([, , f]) => f(pw.next)).length
  const level = !pw.next ? 0 : !RULES[0][2](pw.next) ? 1 : met

  async function saveProfile() {
    setConfirmEmail(false)
    setBusy(true)
    setMsg(null)
    try {
      const d = await api.update({ name: name.trim(), email: email.trim() })
      if (d.token) updateToken(d.token, { name: d.profile.name, email: d.profile.email })
      show(d.profile)
      setMsg({ tone: 'ok', text: 'Changes saved' })
    } catch (e) {
      setMsg({ tone: 'bad', text: e.message })
    } finally {
      setBusy(false)
    }
  }

  function submitProfile(e) {
    e.preventDefault()
    if (!name.trim()) return setMsg({ tone: 'bad', text: 'Enter your name.' })
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg({ tone: 'bad', text: 'Enter a valid email address.' })
    if (email.trim().toLowerCase() !== p.email.toLowerCase()) return setConfirmEmail(true)
    saveProfile()
  }

  async function submitPassword(e) {
    e.preventDefault()
    setPwMsg(null)
    if (!pw.current) return setPwMsg({ tone: 'bad', text: 'Enter your current password.' })
    if (pw.next.length < 8) return setPwMsg({ tone: 'bad', text: 'Use at least 8 characters.' })
    if (pw.next !== pw.confirm) return setPwMsg({ tone: 'bad', text: "The new passwords don't match." })
    setPwBusy(true)
    try {
      const d = await api.password(pw.current, pw.next)
      show(d.profile)
      setPw({ current: '', next: '', confirm: '' })
      setPwMsg({ tone: 'ok', text: 'Password updated' })
    } catch (err) {
      setPwMsg({ tone: 'bad', text: err.message })
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="My profile" />
      <section className="card flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xl font-semibold text-white">{(p.name || 'S').trim().charAt(0).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="text-lg font-semibold">{p.name || 'Superadmin'}</p>
          <p className="text-sm text-slate-500">{p.email}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="info">Superadmin</Badge>
            {p.source === 'env' ? <Badge tone="warn">Signed in from .env</Badge> : <Badge tone="ok">Saved account</Badge>}
            {changed && <Badge>Password changed {changed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</Badge>}
          </div>
        </div>
      </section>
      {p.source === 'env' && <Notice>You&apos;re signed in with the bootstrap superadmin from the server&apos;s .env file. Saving your details or password here moves this account into the database, and after that the .env password stops working, so keep your new password safe.</Notice>}

      <form className="card space-y-4" onSubmit={submitProfile}>
        <h2 className="card-title">Account details</h2>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="field">Name<input className="input" value={name} onChange={(e) => { setName(e.target.value); setMsg(null) }} /></label>
          <label className="field">Email<input className="input" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setMsg(null) }} /></label>
        </div>
        <div className="flex justify-end gap-2">
          {dirty && <button type="button" className="btn-ghost" onClick={() => { show(p); setMsg(null) }}>Reset</button>}
          <button className="btn" disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>

      <form className="card space-y-4" onSubmit={submitPassword}>
        <div>
          <h2 className="card-title">Password</h2>
          <p className="text-sm text-slate-500">{changed ? `Last changed ${changed.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : 'Keep your account secure'}</p>
        </div>
        {pwMsg && <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>}
        <PasswordField label="Current password" value={pw.current} onChange={(v) => setPw({ ...pw, current: v })} autoComplete="current-password" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <PasswordField label="New password" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} autoComplete="new-password" />
            <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < level ? LEVEL[level - 1] : 'bg-slate-200 dark:bg-slate-700'}`} />)}</div>
            <ul className="mt-2 space-y-0.5 text-xs">
              {RULES.map(([k, l, f]) => <li key={k} className={f(pw.next) ? 'text-emerald-600' : 'text-slate-500'}>{f(pw.next) ? '✓' : '○'} {l}</li>)}
            </ul>
          </div>
          <div>
            <PasswordField label="Confirm new password" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} autoComplete="new-password" />
            {pw.confirm && <p className={`mt-2 text-xs ${pw.confirm === pw.next ? 'text-emerald-600' : 'text-red-600'}`}>{pw.confirm === pw.next ? 'Passwords match' : "Passwords don't match yet"}</p>}
          </div>
        </div>
        <div className="flex justify-end"><button className="btn" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button></div>
      </form>

      <Modal open={confirmEmail} onClose={() => setConfirmEmail(false)} title="Change sign-in email?" size="sm" footer={<><button className="btn-outline" onClick={() => setConfirmEmail(false)}>Cancel</button><button className="btn" onClick={saveProfile}>Change email</button></>}>
        <p className="text-sm text-slate-600 dark:text-slate-300">You&apos;ll sign in with <b>{email.trim()}</b> from now on.</p>
      </Modal>
    </div>
  )
}
