import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { getBookmarks, removeBookmark } from '../api'
import Icon from '../../components/Icon'
import RichHtml from '../../components/RichHtml'
import { Badge, Empty, ErrorBox, Loading, Notice, PageHeader } from '../../components/Status'

const LETTERS = 'ABCDEFGHIJ'
const optionHtml = (o) => (typeof o === 'string' ? o : o?.text ?? '')

export default function Bookmarks() {
  const { data, error, loading, reload } = useApi(() => getBookmarks().then((r) => r.results || []))
  const [removed, setRemoved] = useState(() => new Set())
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const items = data.filter((q) => !removed.has(q.question_id))

  async function remove(id) {
    setBusy(id)
    setMsg('')
    try {
      await removeBookmark(id)
      setRemoved((s) => new Set(s).add(id))
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Bookmarks" subtitle="Questions you saved for revision" />
      {msg && <div className="mb-4"><Notice tone="bad">{msg}</Notice></div>}
      {items.length === 0 ? (
        <Empty icon="bookmark">No bookmarked questions yet. Bookmark a question from a test report to revise it later.</Empty>
      ) : (
        <div className="space-y-4">
          {items.map((q, i) => {
            const data = q.questionData || {}
            const block = data.en || data[Object.keys(data)[0]] || {}
            const correct = new Set((q.correct_answer || []).map(Number))
            return (
              <article key={q.question_id} className="card">
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-500">Q{i + 1}</span>
                  {q.difficulty && <Badge>{q.difficulty}</Badge>}
                  <button className="btn-ghost ml-auto text-red-600 hover:text-red-700" disabled={busy === q.question_id} onClick={() => remove(q.question_id)}>
                    <Icon name="bookmarkX" className="size-4" /> Remove
                  </button>
                </div>
                <RichHtml html={block.question} className="mb-4 text-slate-800 dark:text-slate-200" />
                {q.type === 'nat' ? (
                  <div className="rounded-lg border-2 border-emerald-500/60 bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-500/10">
                    Correct answer: <b>{String(q.correct_answer)}</b>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {(block.options || []).map((o, idx) => (
                      <li key={idx} className={`flex items-start gap-3 rounded-lg border-2 px-3 py-2 text-sm ${correct.has(idx) ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-500/10' : 'border-slate-100 dark:border-slate-800'}`}>
                        <span className="font-semibold text-slate-500">{LETTERS[idx] || idx + 1}</span>
                        <RichHtml html={optionHtml(o)} className="min-w-0 flex-1" />
                        {correct.has(idx) && <Icon name="checkCircle" className="size-4.5 shrink-0 text-emerald-600" />}
                      </li>
                    ))}
                  </ul>
                )}
                {block.solution && (
                  <div className="mt-4 rounded-lg bg-amber-50/60 px-4 py-3 text-sm dark:bg-amber-500/5">
                    <p className="mb-1 flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400"><Icon name="lightbulb" className="size-4" /> Solution</p>
                    <RichHtml html={block.solution} className="text-slate-700 dark:text-slate-300" />
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
