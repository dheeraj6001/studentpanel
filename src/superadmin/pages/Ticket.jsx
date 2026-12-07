import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { support as api } from '../api'
import Icon from '../../components/Icon'
import { Badge, Notice } from '../../components/Status'
import { useToast } from '../../components/Toast'
import { DL } from '../../components/Drawer'
import { ago, fmtDateTime } from '../../utils/format'
import { CATEGORY, PRIORITY, STATUS } from './Support'

const time = (e) => new Date(e * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
function dayOf(e) {
  const d = new Date(e * 1000)
  const today = new Date()
  const y = new Date()
  y.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

// One support ticket: the conversation with the institute, a reply box and
// status controls. Refreshes every 30 s while the tab is visible.
export default function Ticket() {
  const { ticketId } = useParams()
  const toast = useToast()
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyErr, setReplyErr] = useState('')
  const thread = useRef(null)
  const lastCount = useRef(-1)

  const load = useCallback(
    () =>
      api
        .get(ticketId)
        .then((d) => setTicket(d.results))
        .catch((e) => setError(e.message)),
    [ticketId],
  )

  useEffect(() => {
    let live = true
    const fetchIt = () => api.get(ticketId).then((d) => live && setTicket(d.results)).catch((e) => live && setError(e.message))
    fetchIt()
    const t = setInterval(() => !document.hidden && fetchIt(), 30000)
    return () => {
      live = false
      clearInterval(t)
    }
  }, [ticketId])

  // Stick to the newest message unless the reader has scrolled up.
  useEffect(() => {
    const box = thread.current
    const n = ticket?.messages?.length ?? 0
    if (!box) return
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 120
    if (lastCount.current === -1 || (n !== lastCount.current && near)) box.scrollTop = box.scrollHeight
    lastCount.current = n
  }, [ticket])

  async function send(resolve) {
    if (!reply.trim()) return
    setSending(true)
    setReplyErr('')
    try {
      await api.reply(ticketId, reply.trim())
      if (resolve) await api.setStatus(ticketId, 'resolved')
      setReply('')
      lastCount.current = -1
      await load()
      toast(resolve ? 'Reply sent · ticket resolved' : 'Reply sent')
    } catch (e) {
      setReplyErr(e.message)
    } finally {
      setSending(false)
    }
  }

  async function setStatus(status) {
    const before = ticket.status
    setTicket({ ...ticket, status })
    try {
      await api.setStatus(ticketId, status)
      toast(`Marked ${STATUS[status][0].toLowerCase()}`)
      load()
    } catch (e) {
      setTicket((t) => ({ ...t, status: before }))
      toast(e.message || "Couldn't change the status", 'bad')
    }
  }

  if (error && !ticket) return <><Link className="link mb-4" to="/superadmin/support"><Icon name="arrowLeft" className="size-4" /> All tickets</Link><Notice tone="bad">{error}</Notice></>
  if (!ticket) return <p className="text-sm text-slate-500">Loading…</p>

  const msgs = ticket.messages || []
  // A date line before the first message of each day.
  const days = msgs.map((m) => (m.created_at ? dayOf(m.created_at) : ''))
  const showDay = days.map((d, i) => d && d !== days.slice(0, i).filter(Boolean).at(-1))

  return (
    <>
      <Link className="link mb-4" to="/superadmin/support"><Icon name="arrowLeft" className="size-4" /> All tickets</Link>
      <h1 className="text-2xl font-semibold tracking-tight">{ticket.subject || '(no subject)'}</h1>
      <div className="mt-2 mb-6 flex flex-wrap gap-1.5">
        <Badge tone={(STATUS[ticket.status] || [])[1]}>{(STATUS[ticket.status] || [ticket.status])[0]}</Badge>
        <Badge tone={PRIORITY[ticket.priority]}><span className="capitalize">{ticket.priority || 'normal'} priority</span></Badge>
        <Badge>{CATEGORY[ticket.category] || ticket.category || 'General'}</Badge>
        <Badge>{ticket.institute_name || 'Unknown institute'}</Badge>
        <Badge>Updated {ago(ticket.updated_at || ticket.created_at)}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="card flex flex-col p-0 lg:col-span-2">
          <div ref={thread} className="max-h-[60vh] min-h-64 space-y-4 overflow-y-auto p-5">
            {msgs.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No messages yet. Start the conversation below.</p>}
            {msgs.map((m, i) => {
              const day = days[i]
              const sep = showDay[i]
              const mine = m.sender === 'superadmin'
              const name = m.sender_name || (mine ? 'Support Team' : 'Institute')
              return (
                <div key={i}>
                  {sep && <p className="my-3 text-center text-xs font-medium text-slate-400">{day}</p>}
                  <div className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}>
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold ${mine ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}>
                      {mine ? <Icon name="lifebuoy" className="size-4" /> : name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className={`max-w-[80%] ${mine ? 'text-right' : ''}`}>
                      <p className="mb-1 text-xs text-slate-500"><b className="text-slate-700 dark:text-slate-300">{name}</b> · <span title={fmtDateTime(m.created_at)}>{m.created_at ? time(m.created_at) : ''}</span></p>
                      <div className={`inline-block rounded-2xl px-4 py-2.5 text-left text-sm whitespace-pre-wrap ${mine ? 'rounded-tr-sm bg-indigo-600 text-white' : 'rounded-tl-sm bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>{m.message}</div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            {ticket.status === 'closed' && <p className="mb-2 text-xs text-slate-500">This ticket is closed. Replying will reach the institute but won&apos;t reopen it.</p>}
            {replyErr && <div className="mb-2"><Notice tone="bad">{replyErr}</Notice></div>}
            <textarea
              className="input"
              rows={3}
              placeholder="Write a reply… (Ctrl+Enter to send)"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault()
                  send(false)
                }
              }}
            />
            <div className="mt-2 flex justify-end gap-2">
              {ticket.status !== 'resolved' && <button className="btn-outline" disabled={sending || !reply.trim()} onClick={() => send(true)}>Send &amp; resolve</button>}
              <button className="btn" disabled={sending || !reply.trim()} onClick={() => send(false)}><Icon name="send" className="size-4" /> {sending ? 'Sending…' : 'Send reply'}</button>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <section className="card">
            <h2 className="card-title mb-3">Status</h2>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(STATUS).map(([k, [l]]) => (
                <button key={k} aria-pressed={ticket.status === k} onClick={() => ticket.status !== k && setStatus(k)} className={`rounded-lg border px-3 py-2 text-sm font-medium ${ticket.status === k ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>{l}</button>
              ))}
            </div>
          </section>
          <section className="card">
            <h2 className="card-title mb-3">Details</h2>
            <DL
              rows={[
                ['Institute', ticket.institute_name || 'Unknown institute'],
                ['Category', CATEGORY[ticket.category] || ticket.category || 'General'],
                ['Priority', <span className="capitalize">{ticket.priority || '—'}</span>],
                ['Created', fmtDateTime(ticket.created_at)],
                ['Updated', fmtDateTime(ticket.updated_at || ticket.created_at)],
                ['Messages', msgs.length],
                ['Ticket ID', <button className="link font-mono text-xs" onClick={() => navigator.clipboard?.writeText(ticketId).then(() => toast('Ticket ID copied'))}>{ticketId}</button>],
              ]}
            />
          </section>
        </aside>
      </div>
    </>
  )
}
