import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { checkin } from '../api'
import Icon from '../../components/Icon'

// Where an attendance QR code lands: /student/attendance/checkin?token=…
// Opening the link is the check-in; it runs once on load.
export default function Checkin() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [state, setState] = useState({ loading: true })
  const sent = useRef(false)

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    checkin(token)
      .then((result) => setState({ result }))
      .catch((err) => setState({ error: err.message }))
  }, [token])

  return (
    <div className="card mx-auto mt-10 max-w-md py-10 text-center">
      {state.loading ? (
        <p className="text-sm text-slate-500">Checking you in…</p>
      ) : state.result ? (
        <>
          <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10">
            <Icon name="check" className="size-8" />
          </span>
          <h1 className="text-xl font-semibold">You&apos;re marked present</h1>
          <p className="mt-1 text-sm text-slate-500">
            {state.result.session_title}
            {state.result.session_date ? ` · ${state.result.session_date}` : ''}
          </p>
        </>
      ) : (
        <>
          <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/10">
            <Icon name="close" className="size-8" />
          </span>
          <h1 className="text-xl font-semibold">Check-in failed</h1>
          <p className="mt-1 text-sm text-slate-500">{state.error || 'Something went wrong. Please try again.'}</p>
        </>
      )}
      <Link className="btn-outline mx-auto mt-6" to="/student/attendance">View my attendance</Link>
    </div>
  )
}
