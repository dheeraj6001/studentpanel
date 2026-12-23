import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import Icon from '../../components/Icon'
import { Notice } from '../../components/Status'

const HIGHLIGHTS = [
  ['tests', 'Timed mock tests', 'A real exam-like console'],
  ['results', 'Detailed analytics', 'Section-wise scores and solutions'],
  ['documents', 'Study material', 'Notes and PDFs from your packages'],
]

// Decorative preview of a result card, so the brand panel shows what the student gets.
function ResultPreview() {
  const sections = [
    ['Physics', 82, 'bg-sky-300'],
    ['Chemistry', 68, 'bg-amber-300'],
    ['Mathematics', 91, 'bg-emerald-300'],
  ]
  return (
    <div aria-hidden="true" className="relative">
      <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-indigo-200 uppercase">Full mock test · 3</p>
            <p className="mt-1 text-sm font-semibold">Your result</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30">
            <Icon name="trophy" className="size-3.5" /> Top 8%
          </span>
        </div>
        <div className="mt-5 flex items-center gap-5">
          <div className="relative grid size-20 shrink-0 place-items-center rounded-full bg-[conic-gradient(white_0_80%,rgb(255_255_255/0.15)_80%_100%)]">
            <div className="grid size-15 place-items-center rounded-full bg-indigo-800">
              <span className="text-lg font-bold tabular-nums">80%</span>
            </div>
          </div>
          <ul className="flex-1 space-y-2.5">
            {sections.map(([name, pct, color]) => (
              <li key={name}>
                <div className="flex justify-between text-xs">
                  <span className="text-indigo-100">{name}</span>
                  <span className="font-semibold tabular-nums">{pct}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-white/15">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="absolute -right-4 -bottom-6 flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 text-slate-900 shadow-xl shadow-indigo-950/30">
        <span className="grid size-8 place-items-center rounded-lg bg-indigo-100 text-indigo-600">
          <Icon name="clock" className="size-4" />
        </span>
        <div className="text-xs">
          <p className="font-semibold">Next test in 2 days</p>
          <p className="text-slate-500">Stay on track</p>
        </div>
      </div>
    </div>
  )
}

export default function Login() {
  const { role, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (role === 'student') return <Navigate to="/student/dashboard" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login('student', { username: username.trim(), password })
      navigate(location.state?.from || '/student/dashboard', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const checkCaps = (e) => setCapsLock(!!e.getModifierState?.('CapsLock'))

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] dark:bg-slate-950">
      {/* Brand panel (desktop) */}
      <section className="relative m-3 hidden overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.12)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-fuchsia-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <Icon name="cap" />
          </span>
          <span className="text-lg font-semibold">Student Panel</span>
        </div>

        <div className="relative my-auto grid max-w-lg gap-12 py-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100 ring-1 ring-white/15">
              <Icon name="sparkles" className="size-3.5" /> Your exam prep, in one place
            </span>
            <h2 className="mt-5 text-5xl leading-[1.05] font-semibold tracking-tight">
              Prepare smarter.
              <br />
              <span className="bg-gradient-to-r from-white to-indigo-200 bg-clip-text text-transparent">Score higher.</span>
            </h2>
          </div>
          <div className="mr-4">
            <ResultPreview />
          </div>
          <ul className="grid grid-cols-3 gap-3">
            {HIGHLIGHTS.map(([icon, title, text]) => (
              <li key={title} className="rounded-xl bg-white/[0.07] p-3.5 ring-1 ring-white/10">
                <Icon name={icon} className="size-5 text-indigo-200" />
                <p className="mt-2.5 text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs leading-snug text-indigo-200">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-indigo-200">© {new Date().getFullYear()} Student Panel</p>
      </section>

      {/* Sign-in form */}
      <section className="relative flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-indigo-50 to-transparent lg:hidden dark:from-indigo-500/10" />
        <div className="relative w-full max-w-sm">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
              <Icon name="cap" />
            </span>
            <span className="text-lg font-semibold">Student Panel</span>
          </div>

          <span className="mb-5 hidden size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 lg:grid dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20">
            <Icon name="user" className="size-6" />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Sign in to continue your preparation.</p>

          <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
            <label className="field">
              Email or mobile
              <div className="relative">
                <Icon name="mail" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400" />
                <input
                  className="input h-12 rounded-xl pl-11"
                  placeholder="you@example.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </label>
            <label className="field">
              Password
              <div className="relative">
                <Icon name="lock" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400" />
                <input
                  className="input h-12 rounded-xl pr-12 pl-11"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={checkCaps}
                  onKeyDown={checkCaps}
                  onBlur={() => setCapsLock(false)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  <Icon name="eye" className={`size-4.5 ${showPassword ? 'text-indigo-600 dark:text-indigo-400' : ''}`} />
                </button>
              </div>
              {capsLock && (
                <span className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <Icon name="alert" className="size-3.5" /> Caps Lock is on
                </span>
              )}
            </label>

            {error && <Notice tone="bad">{error}</Notice>}

            <button className="btn mt-1 h-12 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-base shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-violet-500" disabled={busy}>
              {busy ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in <Icon name="arrowRight" className="size-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
            <Icon name="lifebuoy" className="mt-0.5 size-4.5 shrink-0 text-slate-400" />
            <p className="text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-200">Trouble signing in?</span> Your login is set up by your institute. Contact them to reset your password.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
