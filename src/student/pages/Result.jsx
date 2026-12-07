import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { addBookmark, getResult, removeBookmark } from '../api'
import AnswerMix from '../../components/AnswerMix'
import Icon from '../../components/Icon'
import RichHtml from '../../components/RichHtml'
import { Badge, ErrorBox, Loading, Stat } from '../../components/Status'
import { formatDate } from '../../utils/format'

export function ScoreRing({ pct, label, sub, size = 'size-36' }) {
  const v = Math.max(0, Math.min(100, pct || 0))
  const r = 52
  const c = 2 * Math.PI * r
  const color = v >= 70 ? 'text-emerald-500' : v >= 40 ? 'text-amber-500' : 'text-red-500'
  return (
    <div className={`relative ${size} shrink-0`}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-slate-100 dark:stroke-slate-800" />
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" strokeLinecap="round" stroke="currentColor" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} className={`${color} transition-all duration-700`} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">{label ?? `${Math.round(v)}%`}</p>
          {sub && <p className="text-xs text-slate-500">{sub}</p>}
        </div>
      </div>
    </div>
  )
}

const STATUS = {
  correct: { tone: 'ok', label: 'Correct', box: 'bg-emerald-500 text-white' },
  wrong: { tone: 'bad', label: 'Wrong', box: 'bg-red-500 text-white' },
  skipped: { tone: 'slate', label: 'Skipped', box: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300' },
  unknown: { tone: 'slate', label: 'Unavailable', box: 'bg-slate-100 text-slate-400 dark:bg-slate-800' },
}

function Question({ q, subjectName, onToggleBookmark, busy }) {
  const st = STATUS[q.status] || STATUS.unknown
  return (
    <article id={`q-${q.n}`} className="card scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`grid size-8 place-items-center rounded-lg text-sm font-semibold ${st.box}`}>{q.n}</span>
        <Badge tone={st.tone}>{st.label}</Badge>
        {subjectName && <Badge>{subjectName}</Badge>}
        <span className="text-xs text-slate-500">
          Marks +{q.marks}
          {q.neg_marks ? ` / −${q.neg_marks}` : ''}
        </span>
        {q.awarded_label && (
          <span className={`text-xs font-semibold ${q.awarded > 0 ? 'text-emerald-600' : q.awarded < 0 ? 'text-red-600' : 'text-slate-500'}`}>{q.awarded_label}</span>
        )}
        {q.id && (
          <button
            className={`btn-ghost ml-auto ${q.bookmarked ? 'text-amber-500' : ''}`}
            disabled={busy}
            onClick={() => onToggleBookmark(q)}
            aria-pressed={q.bookmarked}
            title={q.bookmarked ? 'Remove bookmark' : 'Bookmark for revision'}
          >
            <Icon name="bookmark" className={`size-4.5 ${q.bookmarked ? 'fill-amber-400' : ''}`} />
            <span className="hidden sm:inline">{q.bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>
        )}
      </div>

      {q.question_html ? (
        <RichHtml html={q.question_html} className="mb-4 text-slate-800 dark:text-slate-200" />
      ) : (
        <p className="mb-3 text-sm text-slate-500">Question content is unavailable for this item.</p>
      )}

      {q.type === 'nat' ? (
        <div className="space-y-2 text-sm">
          <div className="rounded-lg border-2 border-emerald-500/60 bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">Correct answer: <b>{q.nat_correct}</b></div>
          {q.nat_given != null && (
            <div className={`rounded-lg border-2 px-3 py-2 ${q.status === 'wrong' ? 'border-red-500/60 bg-red-50 dark:bg-red-500/10' : 'border-slate-200 dark:border-slate-700'}`}>
              Your answer: <b>{q.nat_given}</b>
            </div>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {q.options.map((o) => (
            <li
              key={o.letter}
              className={`flex items-start gap-3 rounded-lg border-2 px-3 py-2 text-sm ${
                o.correct
                  ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-500/10'
                  : o.given
                    ? 'border-red-500/60 bg-red-50 dark:bg-red-500/10'
                    : 'border-slate-100 dark:border-slate-800'
              }`}
            >
              <span className="mt-px font-semibold text-slate-500">{o.letter}</span>
              <RichHtml html={o.html} className="min-w-0 flex-1" />
              {o.correct && <Icon name="checkCircle" className="size-4.5 shrink-0 text-emerald-600" />}
              {o.given && !o.correct && <Icon name="xCircle" className="size-4.5 shrink-0 text-red-600" />}
              {o.given && <span className="sr-only">(your answer)</span>}
            </li>
          ))}
        </ul>
      )}

      {q.solution_html && (
        <details className="mt-4 rounded-lg bg-amber-50/60 px-4 py-3 dark:bg-amber-500/5" open={q.status !== 'correct'}>
          <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400">
            <Icon name="lightbulb" className="size-4" /> Solution
          </summary>
          <RichHtml html={q.solution_html} className="mt-2 text-sm text-slate-700 dark:text-slate-300" />
        </details>
      )}
    </article>
  )
}

export default function Result() {
  const { attemptId } = useParams()
  const { hash } = useLocation()
  const { data, error, loading, reload } = useApi(() => getResult(attemptId), [attemptId])
  const [filter, setFilter] = useState('all')
  const [marks, setMarks] = useState({})
  const [busyId, setBusyId] = useState(null)
  const [bookmarkError, setBookmarkError] = useState('')

  const questions = useMemo(
    () => (data?.questions || []).map((q) => (q.id in marks ? { ...q, bookmarked: marks[q.id] } : q)),
    [data, marks],
  )

  // /student/solution/:id lands on #review; jump there once it's rendered.
  useEffect(() => {
    if (data && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [data, hash])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const subjectNames = Object.fromEntries((data.subjects || []).map((s) => [s.id, s.name]))
  const counts = data.review_counts || {}
  const shown = questions.filter((q) => filter === 'all' || q.status === filter)
  const cmp = data.compare

  async function toggleBookmark(q) {
    setBusyId(q.id)
    setBookmarkError('')
    try {
      const res = q.bookmarked ? await removeBookmark(q.id) : await addBookmark(q.id)
      setMarks((m) => ({ ...m, [q.id]: !!res.bookmarked }))
    } catch (err) {
      setBookmarkError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <Link className="link mb-4" to="/student/reports">
        <Icon name="arrowLeft" className="size-4" /> Back to reports
      </Link>

      <section className="card mb-6 flex flex-col items-center gap-6 sm:flex-row">
        <ScoreRing pct={data.pct} sub={`${data.score} / ${data.max_score}`} />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <Badge tone={data.passed ? 'ok' : 'bad'}>{data.passed ? 'Passed' : `Below pass mark (${data.pass_mark}%)`}</Badge>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{data.test_name}</h1>
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate-500 sm:justify-start">
            {data.course && <span className="flex items-center gap-1.5"><Icon name="cap" className="size-4" /> {data.course}</span>}
            {data.submitted_at && <span className="flex items-center gap-1.5"><Icon name="calendar" className="size-4" /> {formatDate(data.submitted_at)}</span>}
            {data.time_taken && <span className="flex items-center gap-1.5"><Icon name="clock" className="size-4" /> {data.time_taken}{data.time_limit ? ` of ${data.time_limit} min` : ''}</span>}
          </div>
          {data.negative_lost && <p className="mt-3 text-sm text-red-600">You lost {data.negative_lost} marks to negative marking.</p>}
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon="target" label="Accuracy" value={data.accuracy != null ? `${data.accuracy}%` : '—'} hint="of questions answered" />
        <Stat icon="checkCircle" tone="ok" label="Correct" value={data.counts.correct} />
        <Stat icon="xCircle" tone="bad" label="Wrong" value={data.counts.wrong} />
        <Stat icon="minusCircle" tone="slate" label="Skipped" value={data.counts.skipped} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {data.subjects?.length > 0 && (
          <section className={`card ${cmp ? 'lg:col-span-3' : 'lg:col-span-5'}`}>
            <h2 className="card-title mb-4">Subject-wise</h2>
            <ul className="space-y-4">
              {data.subjects.map((s) => (
                <li key={s.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-slate-900 dark:text-white">{s.name}</span>
                    <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-300">
                      <b>{s.score}</b>{s.max ? ` / ${s.max}` : ''}{s.pct != null ? ` · ${s.pct}%` : ''}
                    </span>
                  </div>
                  <AnswerMix correct={s.correct} wrong={s.wrong} skipped={s.skipped} />
                  <p className="mt-1 flex gap-3 text-xs text-slate-500">
                    <span>✓ {s.correct}</span><span>✗ {s.wrong}</span><span>– {s.skipped}</span><span className="ml-auto">{s.total} questions</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {cmp && (
          <section className="card lg:col-span-2">
            <div className="card-header">
              <h2 className="card-title">Compared with others</h2>
              <Badge>{cmp.takers} took this test</Badge>
            </div>
            {cmp.rank && (
              <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
                You ranked <b className="text-slate-900 dark:text-white">#{cmp.rank}</b>
                {cmp.beat != null && <> and scored higher than <b className="text-slate-900 dark:text-white">{cmp.beat}%</b> of takers</>}.
              </p>
            )}
            {[
              ['You', data.pct, 'bg-indigo-500'],
              ['Average', cmp.average, 'bg-slate-400'],
              ['Top score', cmp.top, 'bg-emerald-500'],
            ].map(([label, v, bar]) => (
              <div key={label} className="mb-3">
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-300">{label}</span>
                  <span className="font-semibold tabular-nums">{v != null ? `${v}%` : '—'}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(0, v || 0)}%` }} />
                </div>
              </div>
            ))}
          </section>
        )}
      </div>

      {questions.length > 0 && (
        <>
          <section className="card mb-6">
            <div className="card-header">
              <h2 className="card-title">Question map</h2>
              <span className="text-xs text-slate-500">Tap a number to jump to it</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {questions.map((q) => (
                <a key={q.n} href={`#q-${q.n}`} className={`grid size-9 place-items-center rounded-lg text-sm font-semibold ${(STATUS[q.status] || STATUS.unknown).box}`} title={(STATUS[q.status] || STATUS.unknown).label}>
                  {q.n}
                </a>
              ))}
            </div>
          </section>

          <div id="review" className="mb-4 flex flex-wrap items-center gap-2">
            <h2 className="mr-2 text-lg font-semibold text-slate-900 dark:text-white">Review answers</h2>
            {[
              ['all', 'All', questions.length],
              ['correct', 'Correct', counts.correct],
              ['wrong', 'Wrong', counts.wrong],
              ['skipped', 'Skipped', counts.skipped],
            ].map(([key, label, n]) => (
              <button key={key} className={`chip ${filter === key ? 'chip-on' : 'chip-off'}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label} <span className="opacity-70">{n || 0}</span>
              </button>
            ))}
          </div>
          {bookmarkError && <p className="mb-3 text-sm text-red-600">{bookmarkError}</p>}
          <div className="space-y-4">
            {shown.map((q) => (
              <Question key={q.n} q={q} subjectName={subjectNames[q.subject_id]} onToggleBookmark={toggleBookmark} busy={busyId === q.id} />
            ))}
            {shown.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No questions in this group.</p>}
          </div>
        </>
      )}
    </>
  )
}
