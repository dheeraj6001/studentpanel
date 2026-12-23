import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { getResult } from '../api'
import AnswerMix from '../../components/AnswerMix'
import Icon from '../../components/Icon'
import { Badge, ErrorBox, Loading } from '../../components/Status'
import { formatDate } from '../../utils/format'
import QuestionWise from '../components/QuestionWise'
import { AnswerDonut, CompareColumns, DifficultyChart, ScoreProgress, SubjectChart, TimeColumns } from '../components/ReportCharts'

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

// ---------------------------------------------------------------- helpers
const secs = (s) => {
  if (s == null) return '—'
  const v = Math.max(0, Math.round(s))
  const h = Math.floor(v / 3600)
  const m = Math.floor((v % 3600) / 60)
  const r = v % 60
  if (h) return `${h}h ${m}m`
  return m ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`
}
const pctText = (v) => (v == null ? '—' : `${v}%`)
const num = (v) => Number(v) || 0

const STATUS = {
  correct: { label: 'Correct', tone: 'ok', dot: 'bg-emerald-500' },
  wrong: { label: 'Wrong', tone: 'bad', dot: 'bg-red-500' },
  skipped: { label: 'Not attempted', tone: 'slate', dot: 'bg-slate-300' },
  unknown: { label: 'Unavailable', tone: 'slate', dot: 'bg-slate-200' },
}
const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }

function Section({ title, subtitle, icon, children, className = '', action }) {
  return (
    <section className={`card break-inside-avoid ${className}`}>
      <div className="card-header">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
              <Icon name={icon} className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="card-title">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Kpi({ label, value, hint, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-200',
    ok: 'border-emerald-200 bg-emerald-50/50',
    bad: 'border-red-200 bg-red-50/50',
    warn: 'border-amber-200 bg-amber-50/50',
    info: 'border-indigo-200 bg-indigo-50/50',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 ${tones[tone]}`}>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

// A labelled horizontal bar; `value` and `max` in the same unit.
function Bar({ label, value, max, text, color = 'bg-indigo-500' }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (num(value) / max) * 100)) : 0
  return (
    <div>
      <div className="mb-1 flex justify-between gap-3 text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-900 tabular-nums">{text}</span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${w}%` }} />
      </div>
    </div>
  )
}

function Th({ children, right }) {
  return <th className={`th ${right ? 'text-right' : ''}`}>{children}</th>
}
function Td({ children, right, strong }) {
  return <td className={`td ${right ? 'text-right tabular-nums' : ''} ${strong ? 'font-semibold text-slate-900' : ''}`}>{children}</td>
}

// Plain-language observations drawn from the figures above.
function insightsFor(d) {
  const out = []
  const subj = (d.subjects || []).filter((s) => s.pct != null)
  const t = d.time || {}
  const wrong = d.counts.wrong
  const skipped = d.counts.skipped
  if (d.passed) out.push(['ok', `You cleared the pass mark of ${d.pass_mark}% with ${d.pct}%.`])
  else {
    const need = Math.max(0, (d.pass_mark / 100) * num(d.max_score) - num(d.score))
    out.push(['bad', `You were ${need.toFixed(need % 1 ? 2 : 0)} marks short of the pass mark (${d.pass_mark}%).`])
  }
  if (subj.length > 1) {
    const best = [...subj].sort((a, b) => b.pct - a.pct)[0]
    const worst = [...subj].sort((a, b) => a.pct - b.pct)[0]
    if (best.id !== worst.id) {
      out.push(['ok', `Strongest subject: ${best.name} (${best.pct}%).`])
      out.push(['warn', `Needs the most work: ${worst.name} (${worst.pct}%).`])
    }
  }
  if (num(d.marks?.negative) > 0)
    out.push(['bad', `${wrong} wrong answer${wrong === 1 ? '' : 's'} cost you ${d.marks.negative} marks in negative marking.`])
  if (d.accuracy != null && d.accuracy < 50 && wrong > 0)
    out.push(['warn', `Accuracy was ${d.accuracy}%: attempt fewer questions you're unsure of, or revise these topics first.`])
  if (d.attempt_rate != null && d.attempt_rate < 60 && skipped > 0)
    out.push(['warn', `You left ${skipped} of ${d.counts.total} questions unattempted (attempt rate ${d.attempt_rate}%).`])
  if (t.used_pct != null && t.used_pct < 50)
    out.push(['info', `You used only ${t.used_pct}% of the allowed time. The remaining time could go to reviewing or attempting more questions.`])
  if (t.used_pct != null && t.used_pct >= 95 && skipped > 0)
    out.push(['warn', 'You ran close to the time limit with questions left: practise pacing across sections.'])
  const bs = t.by_status || {}
  if (bs.wrong?.avg_seconds && bs.correct?.avg_seconds && bs.wrong.avg_seconds > bs.correct.avg_seconds * 1.3)
    out.push(['info', `You spent longer on questions you got wrong (${secs(bs.wrong.avg_seconds)}) than on ones you got right (${secs(bs.correct.avg_seconds)}).`])
  if (d.compare?.percentile != null) out.push(['info', `You scored at or above ${d.compare.percentile}% of candidates (percentile).`])
  return out
}

// ------------------------------------------------------------------ page
// A printable exam report: scorecard, comparison and analysis by subject,
// difficulty, time and question. Question text and solutions aren't shown.
export default function Result() {
  const { attemptId } = useParams()
  const { data: d, error, loading, reload } = useApi(() => getResult(attemptId), [attemptId])
  const [showMap, setShowMap] = useState(false)

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const cmp = d.compare
  const t = d.time || {}
  const maxScore = num(d.max_score)
  const subjects = d.subjects || []
  const questions = d.questions || []
  const insights = insightsFor(d)
  const reportNo = String(d.attempt_id || '').slice(-8).toUpperCase()
  const toneFor = { ok: 'text-emerald-700 bg-emerald-50 border-emerald-200', bad: 'text-red-700 bg-red-50 border-red-200', warn: 'text-amber-800 bg-amber-50 border-amber-200', info: 'text-indigo-700 bg-indigo-50 border-indigo-200' }
  const iconFor = { ok: 'checkCircle', bad: 'xCircle', warn: 'alert', info: 'lightbulb' }

  return (
    <div className="space-y-6 print:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link className="link" to="/student/reports">
          <Icon name="arrowLeft" className="size-4" /> Back to reports
        </Link>
        <button className="btn-outline btn-sm" onClick={() => window.print()}>
          <Icon name="download" className="size-4" /> Print / save as PDF
        </button>
      </div>

      {/* ---------- scorecard header */}
      <section className="card break-inside-avoid overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 text-white print:bg-indigo-600">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-widest text-indigo-100 uppercase">Score report</p>
            <h1 className="mt-0.5 truncate text-xl font-semibold sm:text-2xl">{d.test_name}</h1>
          </div>
          <div className="text-right text-xs text-indigo-100">
            <p>Report no.</p>
            <p className="font-mono text-sm font-semibold text-white">{reportNo}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-6 py-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Candidate', d.candidate?.name || '—'],
            ['Email', d.candidate?.email || '—'],
            ['Course', d.course || '—'],
            ['Submitted', d.submitted_at ? formatDate(d.submitted_at) : '—'],
            ['Time taken', `${d.time_taken || '—'}${d.time_limit ? ` / ${d.time_limit} min` : ''}`],
            ['Questions', d.counts.total],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="truncate font-medium text-slate-900" title={String(v)}>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- result summary */}
      <section className="card break-inside-avoid">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-5">
            <ScoreRing pct={d.pct} sub={`${d.score} / ${d.max_score}`} />
            <div>
              <Badge tone={d.passed ? 'ok' : 'bad'}>{d.passed ? 'PASS' : 'NOT CLEARED'}</Badge>
              <p className="mt-2 text-3xl font-semibold text-slate-900 tabular-nums">
                {d.score}
                <span className="text-lg font-normal text-slate-400"> / {d.max_score}</span>
              </p>
              <p className="text-sm text-slate-500">Pass mark {d.pass_mark}%</p>
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label="Rank" value={cmp?.rank ? `#${cmp.rank}` : '—'} hint={cmp ? `of ${cmp.takers} candidates` : 'no other candidates yet'} tone="info" />
            <Kpi label="Percentile" value={cmp?.percentile != null ? cmp.percentile : '—'} hint={cmp ? `beat ${cmp.beat}% of others` : ' '} tone="info" />
            <Kpi label="Accuracy" value={pctText(d.accuracy)} hint="of attempted questions" tone={d.accuracy >= 70 ? 'ok' : d.accuracy >= 40 ? 'warn' : 'bad'} />
            <Kpi label="Attempt rate" value={pctText(d.attempt_rate)} hint={`${d.counts.correct + d.counts.wrong} of ${d.counts.total} attempted`} />
          </div>
        </div>
      </section>

      {/* ---------- key figures */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Correct" value={d.counts.correct} tone="ok" />
        <Kpi label="Wrong" value={d.counts.wrong} tone="bad" />
        <Kpi label="Not attempted" value={d.counts.skipped} />
        <Kpi label="Marks gained" value={`+${d.marks?.positive ?? 0}`} tone="ok" />
        <Kpi label="Negative marks" value={num(d.marks?.negative) ? `−${d.marks.negative}` : '0'} tone={num(d.marks?.negative) ? 'bad' : 'slate'} />
        <Kpi label="Avg time / question" value={secs(t.avg_per_question)} />
      </div>

      {/* ---------- charts at a glance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Section title="Answer distribution" subtitle="Share of questions by result" icon="target">
          <AnswerDonut counts={d.counts} />
        </Section>
        {questions.length > 0 && (
          <Section title="Score progression" subtitle="Your running score after each question" icon="chart" className="lg:col-span-2">
            <ScoreProgress questions={questions} passScore={(num(d.pass_mark) / 100) * maxScore} maxScore={maxScore} />
          </Section>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ---------- comparison */}
        <Section title="Performance vs others" subtitle={cmp ? `${cmp.takers} candidates took this test (latest attempt each)` : null} icon="users">
          {cmp ? (
            <div className="space-y-4">
              <CompareColumns you={d.score} average={cmp.average_score} top={cmp.top_score} max={maxScore} />
              <p className="text-sm text-slate-600">
                {num(d.score) >= num(cmp.average_score)
                  ? `You scored ${(num(d.score) - num(cmp.average_score)).toFixed(2).replace(/\.?0+$/, '')} marks above the average.`
                  : `You scored ${(num(cmp.average_score) - num(d.score)).toFixed(2).replace(/\.?0+$/, '')} marks below the average.`}
              </p>
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
              The comparison with average and topper marks appears once other candidates have taken this test.
            </p>
          )}
        </Section>

        {/* ---------- answer split + difficulty */}
        <Section title="Answer analysis" subtitle="By result and by question difficulty" icon="target">
          <AnswerMix correct={d.counts.correct} wrong={d.counts.wrong} skipped={d.counts.skipped} className="h-3" />
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
            {['correct', 'wrong', 'skipped'].map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className={`size-2.5 rounded-full ${STATUS[k].dot}`} /> {STATUS[k].label} {d.counts[k]}
              </span>
            ))}
          </div>
          {d.difficulty?.length > 0 && (
            <div className="mt-5">
              <p className="mb-3 text-xs font-medium tracking-wide text-slate-500 uppercase">Result by difficulty</p>
              <DifficultyChart levels={d.difficulty} />
            </div>
          )}
          {d.difficulty?.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr><Th>Difficulty</Th><Th right>Questions</Th><Th right>Correct</Th><Th right>Wrong</Th><Th right>Skipped</Th><Th right>Accuracy</Th></tr>
                </thead>
                <tbody>
                  {d.difficulty.map((l) => (
                    <tr key={l.level}>
                      <Td strong>{LEVEL[l.level] || l.level}</Td><Td right>{l.total}</Td><Td right>{l.correct}</Td><Td right>{l.wrong}</Td><Td right>{l.skipped}</Td><Td right>{pctText(l.accuracy)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </div>

      {/* ---------- subject-wise */}
      {subjects.length > 0 && (
        <Section title="Subject-wise analysis" subtitle="Marks, accuracy and time in each section" icon="book">
          <div className="mb-6 max-w-3xl">
            <SubjectChart subjects={subjects} compare={cmp} />
          </div>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <Th>Subject</Th><Th right>Questions</Th><Th right>Attempted</Th><Th right>Correct</Th><Th right>Wrong</Th>
                  <Th right>Marks</Th><Th right>Score %</Th><Th right>Accuracy</Th><Th right>Time spent</Th><Th right>Avg / question</Th>
                  {cmp && <><Th right>Average</Th><Th right>Topper</Th></>}
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <Td strong>
                      {s.name}
                      <AnswerMix correct={s.correct} wrong={s.wrong} skipped={s.skipped} className="mt-1.5 h-1.5 w-32" />
                    </Td>
                    <Td right>{s.total}</Td><Td right>{s.attempted}</Td><Td right>{s.correct}</Td><Td right>{s.wrong}</Td>
                    <Td right strong>{s.score}{s.max ? ` / ${s.max}` : ''}</Td>
                    <Td right>{pctText(s.pct)}</Td><Td right>{pctText(s.accuracy)}</Td>
                    <Td right>{secs(s.time_seconds)}</Td><Td right>{secs(s.avg_time)}</Td>
                    {cmp && <><Td right>{s.others_avg ?? '—'}</Td><Td right>{s.top ?? '—'}</Td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* ---------- time management */}
      <Section title="Time management" subtitle={t.limit_seconds ? `${secs(t.spent_seconds)} used of ${secs(t.limit_seconds)}` : `${secs(t.spent_seconds)} used`} icon="clock">
        {questions.length > 0 && (
          <div className="mb-6">
            <p className="mb-3 text-xs font-medium tracking-wide text-slate-500 uppercase">Time spent on each question</p>
            <TimeColumns questions={questions} avg={t.avg_per_question} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            {t.limit_seconds ? (
              <Bar label="Time used" value={t.spent_seconds} max={t.limit_seconds} text={`${pctText(t.used_pct)} of the time limit`} color={t.used_pct >= 90 ? 'bg-amber-500' : 'bg-indigo-500'} />
            ) : null}
            <div className="grid grid-cols-3 gap-3">
              {['correct', 'wrong', 'skipped'].map((k) => (
                <Kpi key={k} label={`Avg on ${k === 'skipped' ? 'skipped' : k}`} value={secs(t.by_status?.[k]?.avg_seconds)} hint={`${t.by_status?.[k]?.count ?? 0} question${t.by_status?.[k]?.count === 1 ? '' : 's'}`} tone={k === 'correct' ? 'ok' : k === 'wrong' ? 'bad' : 'slate'} />
              ))}
            </div>
            {subjects.length > 1 && (
              <div className="space-y-3">
                <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Time by subject</p>
                {subjects.map((s) => (
                  <Bar key={s.id} label={s.name} value={s.time_seconds} max={Math.max(...subjects.map((x) => x.time_seconds), 1)} text={secs(s.time_seconds)} color="bg-violet-500" />
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Questions you spent longest on</p>
            {t.slowest?.length ? (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {t.slowest.map((q) => (
                  <li key={q.n} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 font-semibold">{q.n}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-600">{q.subject_name || '—'}{q.difficulty ? ` · ${LEVEL[q.difficulty] || q.difficulty}` : ''}</span>
                    <Badge tone={STATUS[q.status]?.tone}>{STATUS[q.status]?.label}</Badge>
                    <span className="w-16 text-right font-semibold tabular-nums">{secs(q.time_seconds)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No per-question time was recorded for this attempt.</p>
            )}
          </div>
        </div>
      </Section>

      {/* ---------- insights */}
      {insights.length > 0 && (
        <Section title="Key insights" icon="lightbulb">
          <ul className="grid gap-2 sm:grid-cols-2">
            {insights.map(([tone, text], i) => (
              <li key={i} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${toneFor[tone]}`}>
                <Icon name={iconFor[tone]} className="mt-0.5 size-4 shrink-0" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* ---------- question-wise */}
      {questions.length > 0 && (
        <Section title="Question-wise analysis" subtitle={`Result, marks and time for all ${questions.length} questions.`}
          action={
            <button type="button" className="btn-outline btn-sm shrink-0 print:hidden" onClick={() => setShowMap((v) => !v)} aria-expanded={showMap}>
              {showMap ? 'Hide question map' : 'View question map'}
            </button>
          } icon="list">
          <QuestionWise questions={questions} showGrid={showMap} />
        </Section>
      )}

      <p className="pb-2 text-center text-xs text-slate-400">
        Report {reportNo} · generated {formatDate(new Date().toISOString())}
      </p>
    </div>
  )
}
