import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Icon from './Icon'
import { Notice } from './Status'

// What the superadmin console covers, shown beside the form.
const FEATURES = [
  ['building', 'Institutes', 'Create, open and manage every institute'],
  ['activity', 'Usage & health', 'Live usage, storage and service status'],
  ['lifebuoy', 'Support', 'Tickets and live chat from institutes'],
  ['database', 'Data', 'Students, tests and question bank at a glance'],
]

// Email + password sign-in used by the superadmin panel.
export default function LoginScreen({ role, title, subtitle, home }) {
  const { role: current, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (current === role) return <Navigate to={home} replace />

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(role, { email: email.trim(), password })
      navigate(location.state?.from || home, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const capsCheck = (e) => setCaps(Boolean(e.getModifierState?.('CapsLock')))

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.1fr_1fr]">
      {/* brand panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-blue-900 via-blue-700 to-sky-500 p-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }}
        />
        <div className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 size-96 rounded-full bg-blue-400/25 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <Icon name="cap" className="size-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">{title}</span>
        </div>

        <div className="relative my-auto max-w-md">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-100 ring-1 ring-white/15">
            <Icon name="lock" className="size-3.5" /> Platform control centre
          </p>
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Every institute,
            <br />
            <span className="bg-gradient-to-r from-sky-200 to-cyan-100 bg-clip-text text-transparent">one console.</span>
          </h2>
          <ul className="mt-10 space-y-5">
            {FEATURES.map(([icon, name, text]) => (
              <li key={name} className="flex items-start gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon name={icon} className="size-5 text-sky-100" />
                </span>
                <div>
                  <p className="font-medium">{name}</p>
                  <p className="text-sm text-sky-100/80">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-sky-100/70">© {new Date().getFullYear()} · Authorised personnel only</p>
      </aside>

      {/* form */}
      <main className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-lg shadow-sky-500/30">
              <Icon name="cap" className="size-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">{title}</span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {error && <Notice tone="bad">{error}</Notice>}

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Email address</span>
              <span className="relative block">
                <Icon name="mail" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400" />
                <input
                  className="input h-11 pl-10"
                  type="email"
                  autoComplete="username"
                  placeholder="you@company.com"
                  autoFocus
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Password</span>
              <span className="relative block">
                <Icon name="key" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400" />
                <input
                  className="input h-11 pr-11 pl-10"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={capsCheck}
                  onKeyDown={capsCheck}
                />
                <button
                  type="button"
                  className={`absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 hover:bg-slate-100 ${show ? 'text-sky-600' : 'text-slate-400 hover:text-slate-600'}`}
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  aria-pressed={show}
                >
                  <Icon name="eye" className="size-4.5" />
                </button>
              </span>
              {caps && (
                <span className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                  <Icon name="alert" className="size-3.5" /> Caps Lock is on
                </span>
              )}
            </label>

            <button
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-sky-500 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:from-blue-500 hover:to-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={busy}
            >
              {busy ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <Icon name="arrowRight" className="size-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-slate-400">
            <Icon name="lock" className="size-3.5" /> Secure sign-in · restricted to platform administrators
          </p>
        </div>
      </main>
    </div>
  )
}
