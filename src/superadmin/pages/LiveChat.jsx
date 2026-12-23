import { useEffect, useMemo, useRef, useState } from 'react'
import { livechat } from '../api'
import Icon from '../../components/Icon'
import { Notice, PageHeader } from '../../components/Status'
import { useToast } from '../../components/Toast'
import { useEventStream } from '../useEventStream'
import { ago, colorFor } from '../../utils/format'

// Inbox keys are "<institute id>_<thread>": thread is "support" (the
// institute's chat with the platform) or a flagship brand's student chat.
const splitKey = (key) => ({ instituteId: key.slice(0, 24), thread: key.slice(25) })
const initials = (n) => (String(n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('') || '?').toUpperCase()
const time = (ms) => (ms ? new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '')
const day = (ms) => (ms ? new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : '')

function LiveDot({ status }) {
  const map = {
    live: ['bg-emerald-500', 'Live'],
    connecting: ['bg-amber-400 animate-pulse', 'Connecting…'],
    reconnecting: ['bg-amber-400 animate-pulse', 'Reconnecting…'],
    closed: ['bg-red-500', 'Disconnected'],
  }
  const [dot, label] = map[status] || map.connecting
  return (
    <span className="flex items-center gap-1.5 text-xs text-slate-500">
      <span className={`size-2 rounded-full ${dot}`} /> {label}
    </span>
  )
}

function Thread({ chatKey, entry }) {
  const { instituteId, thread } = splitKey(chatKey)
  const toast = useToast()
  const { data, status } = useEventStream(livechat.threadUrl(instituteId, thread))
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const messages = useMemo(() => Object.entries(data).map(([k, m]) => ({ key: k, ...m })).sort((a, b) => (a.at || 0) - (b.at || 0)), [data])

  // Seen: clear the unread count when opened and whenever a message arrives.
  const unread = entry?.unread || 0
  useEffect(() => {
    if (unread) livechat.markRead(instituteId, thread).catch(() => {})
  }, [instituteId, thread, unread, messages.length])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  async function submit(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true)
    try {
      await livechat.send(instituteId, thread, body)
      setText('')
    } catch (err) {
      toast(err.message, 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
        <span className="grid size-10 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: colorFor(entry?.title) }}>
          {initials(entry?.title)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">{entry?.title || 'Chat'}</p>
          <p className="truncate text-xs text-slate-500">
            {entry?.kind === 'student' ? `Student · ${entry?.institute || ''}` : 'Institute support chat'}
          </p>
        </div>
        <LiveDot status={status} />
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto bg-slate-50 px-5 py-4">
        {status !== 'live' && !messages.length && <p className="py-10 text-center text-sm text-slate-400">Loading messages…</p>}
        {status === 'live' && !messages.length && <p className="py-10 text-center text-sm text-slate-400">No messages yet. Say hello.</p>}
        {messages.map((m, i) => {
          const mine = m.sender === 'super'
          const d = day(m.at)
          const sep = i === 0 || d !== day(messages[i - 1].at)
          return (
            <div key={m.key}>
              {sep && <div className="my-3 text-center text-[11px] font-medium text-slate-400">{d}</div>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${mine ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'}`}>
                  {!mine && <p className="mb-0.5 text-xs font-semibold text-slate-500">{m.name}</p>}
                  <p className="break-words whitespace-pre-wrap">{m.text}</p>
                  <p className={`mt-1 text-right text-[10px] ${mine ? 'text-blue-100' : 'text-slate-400'}`}>{time(m.at)}</p>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={end} />
      </div>

      <form onSubmit={submit} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3">
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e)
          }}
          placeholder="Type a message…  (Shift+Enter for a new line)"
          className="input max-h-32 min-h-[42px] flex-1 resize-y"
          maxLength={4000}
        />
        <button className="btn" disabled={busy || !text.trim()}>
          <Icon name="send" className="size-4" /> Send
        </button>
      </form>
    </div>
  )
}

export default function LiveChat() {
  const { data: inbox, status } = useEventStream(livechat.inboxUrl())
  const [selected, setSelected] = useState(null)
  const [q, setQ] = useState('')

  const chats = useMemo(
    () =>
      Object.entries(inbox)
        .map(([key, v]) => ({ key, ...v }))
        .filter((c) => !q || `${c.title} ${c.institute}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => (b.last_at || 0) - (a.last_at || 0)),
    [inbox, q],
  )
  const unreadTotal = Object.values(inbox).reduce((a, c) => a + (c.unread || 0), 0)

  return (
    <div>
      <PageHeader title="Live chat" subtitle={unreadTotal ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'}` : 'Chats with institutes and flagship-brand students'}>
        <LiveDot status={status} />
      </PageHeader>

      {status === 'closed' && (
        <div className="mb-4">
          <Notice tone="bad">The live connection was refused. Sign out and back in to refresh the login cookie the chat stream uses.</Notice>
        </div>
      )}

      <div className="card grid h-[calc(100vh-15rem)] min-h-[480px] grid-cols-1 overflow-hidden p-0 md:grid-cols-[320px_1fr]">
        <aside className={`flex min-h-0 flex-col border-slate-200 md:border-r ${selected ? 'hidden md:flex' : 'flex'}`}>
          <div className="border-b border-slate-200 p-3">
            <input className="input" placeholder="Search chats…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <ul className="flex-1 overflow-y-auto">
            {chats.map((c) => (
              <li key={c.key}>
                <button
                  onClick={() => setSelected(c.key)}
                  className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition ${selected === c.key ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: colorFor(c.title) }}>
                    {initials(c.title)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${c.unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>{c.title || 'Chat'}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{c.last_at ? ago(new Date(c.last_at)) : ''}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-slate-500">
                        {c.last_sender === 'super' && 'You: '}
                        {c.last_message || (c.kind === 'student' ? c.institute : 'Support')}
                      </span>
                      {c.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-blue-600 px-1.5 text-[11px] font-semibold text-white">{c.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {status === 'live' && !chats.length && <li className="px-4 py-10 text-center text-sm text-slate-400">{q ? 'No chat matches.' : 'No chats yet.'}</li>}
            {status !== 'live' && !chats.length && <li className="px-4 py-10 text-center text-sm text-slate-400">Loading chats…</li>}
          </ul>
        </aside>

        <section className={`min-h-0 ${selected ? 'flex flex-col' : 'hidden md:flex md:flex-col'}`}>
          {selected ? (
            <>
              <button onClick={() => setSelected(null)} className="link px-5 pt-3 md:hidden">
                <Icon name="arrowLeft" className="size-4" /> All chats
              </button>
              <div className="min-h-0 flex-1">
                <Thread key={selected} chatKey={selected} entry={inbox[selected]} />
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-items-center text-center text-sm text-slate-400">
              <div>
                <Icon name="chat" className="mx-auto mb-3 size-10 text-slate-300" />
                Pick a chat to read and reply.
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
