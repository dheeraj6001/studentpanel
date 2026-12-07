import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { changePassword, getProfile, updateProfile } from '../api'
import Icon from '../../components/Icon'
import { Avatar, ErrorBox, Loading, Notice, PageHeader } from '../../components/Status'

const EDITABLE = [
  ['firstname', 'First name'],
  ['lastname', 'Last name'],
  ['college', 'College'],
  ['qualification', 'Qualification'],
  ['address', 'Address', 'sm:col-span-2'],
]

function ProfileForm({ profile }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(EDITABLE.map(([k]) => [k, profile[k] || ''])),
  )
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      await updateProfile(form)
      setMsg({ tone: 'ok', text: 'Profile saved' })
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card p-0" onSubmit={handleSubmit}>
      <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <h2 className="card-title">Personal information</h2>
        <p className="text-sm text-slate-500">Update your details. Email and mobile are used to sign in.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
        {/* Email and mobile are login usernames; the backend doesn't allow editing them here. */}
        <label className="field">
          Email
          <input className="input" value={profile.email || ''} disabled />
        </label>
        <label className="field">
          Mobile
          <input className="input" value={profile.mobile || ''} disabled />
        </label>
        {EDITABLE.map(([key, label, span]) => (
          <label className={`field ${span || ''}`} key={key}>
            {label}
            <input
              className="input"
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        {msg && (
          <div className="sm:col-span-2">
            <Notice tone={msg.tone}>{msg.text}</Notice>
          </div>
        )}
      </div>
      <div className="flex justify-end rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/30">
        <button className="btn" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

function PasswordForm() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const res = await changePassword(current, next)
      setMsg({ tone: 'ok', text: res.msg || 'Password updated' })
      setCurrent('')
      setNext('')
    } catch (err) {
      setMsg({ tone: 'bad', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card p-0" onSubmit={handleSubmit}>
      <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <span className="grid size-9 place-items-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
          <Icon name="lock" className="size-4.5" />
        </span>
        <div>
          <h2 className="card-title">Change password</h2>
          <p className="text-sm text-slate-500">Use a strong password you don't use elsewhere.</p>
        </div>
      </div>
      <div className="flex flex-col gap-5 p-6">
        <label className="field">
          Current password
          <input
            className="input"
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="field">
          New password
          <input
            className="input"
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </div>
      <div className="flex justify-end rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/30">
        <button className="btn" disabled={busy}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </div>
    </form>
  )
}

export default function Settings() {
  const { data, error, loading, reload } = useApi(() => getProfile().then((r) => r.profile))

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const fullName = [data.firstname, data.lastname].filter(Boolean).join(' ') || data.email

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your profile and password" />

      <div className="card mb-6 overflow-hidden p-0">
        <div className="h-24 bg-gradient-to-r from-indigo-500 via-indigo-600 to-violet-600" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <Avatar name={fullName} className="-mt-10 size-20 text-2xl ring-4 ring-white dark:ring-slate-900" />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-slate-900 dark:text-white">{fullName}</h2>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
              {data.email && (
                <span className="flex items-center gap-1.5">
                  <Icon name="mail" className="size-4" /> {data.email}
                </span>
              )}
              {data.mobile && (
                <span className="flex items-center gap-1.5">
                  <Icon name="phone" className="size-4" /> {data.mobile}
                </span>
              )}
              {data.college && (
                <span className="flex items-center gap-1.5">
                  <Icon name="cap" className="size-4" /> {data.college}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ProfileForm profile={data} />
        </div>
        <PasswordForm />
      </div>
    </>
  )
}
