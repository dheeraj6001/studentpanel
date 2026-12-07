import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getProfile, getTestPreview, saveResponse, startTest, submitTest } from '../api'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import RichHtml from '../../components/RichHtml'

// The timed exam console (CBT style). Port of
// backend/app/templates/students/exam/exam.html, student flow only.
//
// Question status follows the usual CBT model:
//   not-visited  -> never opened
//   not-answered -> opened, no answer saved
//   answered / marked / answered-marked
const LETTERS = 'ABCDEFGHIJ'
const LANG_LABELS = { en: 'English', hi: 'हिंदी' }
const optionHtml = (o) => (typeof o === 'string' ? o : o?.text ?? '')
const deadlineKey = (id) => `exam_deadline_${id}`
const hasValue = (v) => v !== null && v !== undefined && v !== ''

function statusOf(r) {
  if (!r) return 'not-visited'
  if (r.status === 'marked_review') return hasValue(r.value) ? 'answered-marked' : 'marked'
  return hasValue(r.value) ? 'answered' : 'not-answered'
}

const SHAPES = {
  'not-visited': 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600',
  'not-answered': 'bg-red-500 text-white',
  answered: 'bg-emerald-500 text-white',
  marked: 'bg-violet-600 text-white rounded-full',
  'answered-marked': 'bg-violet-600 text-white rounded-full ring-2 ring-emerald-400 ring-offset-1 dark:ring-offset-slate-900',
}
const LEGEND = [
  ['not-visited', 'Not visited'],
  ['not-answered', 'Not answered'],
  ['answered', 'Answered'],
  ['marked', 'Marked for review'],
  ['answered-marked', 'Answered & marked'],
]

function Shape({ status, children, className = 'size-9' }) {
  return <span className={`grid place-items-center rounded-md text-sm font-semibold ${className} ${SHAPES[status]}`}>{children}</span>
}

// Sends one answer, retrying a busy/unreachable server; a 4xx can't be
// fixed by retrying, so that one is dropped rather than looping forever.
async function sendSave(payload, tries) {
  try {
    await saveResponse(payload)
  } catch (err) {
    if (err.status && err.status < 500 && err.status !== 429) return
    if (tries <= 1) throw err
    await new Promise((r) => setTimeout(r, 1000))
    return sendSave(payload, tries - 1)
  }
}

const mmss = (sec) => {
  const s = Math.max(0, Math.round(sec || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function countStatuses(questions, responses) {
  const c = { 'not-visited': 0, 'not-answered': 0, answered: 0, marked: 0, 'answered-marked': 0 }
  questions.forEach((q) => c[statusOf(responses[q.question_id])]++)
  return c
}

// ---------------------------------------------------------------- Instructions
function Instructions({ preview, onBegin, starting, error }) {
  const [step, setStep] = useState(1)
  const [ack, setAck] = useState(false)
  const minutes = preview.time_limit || '—'
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <Link to="/student/tests" className="btn-ghost" aria-label="Back to tests"><Icon name="arrowLeft" className="size-4" /></Link>
          <h1 className="min-w-0 flex-1 truncate font-semibold">{preview.test_name || 'Test'}</h1>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <div className="card">
          <h2 className="text-lg font-semibold">{step === 1 ? 'General instructions' : 'Paper-specific instructions'}</h2>
          <p className="mb-4 text-sm text-slate-500">Please read the following carefully.</p>
          {step === 1 ? (
            <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <li>The duration of the examination is <b>{minutes}</b> minutes. The countdown timer at the top of your screen shows the time left.</li>
              <li>When the timer reaches zero, the examination ends and is submitted automatically.</li>
              <li>
                The question palette shows the status of each question:
                <ul className="mt-2 space-y-2">
                  {[
                    ['not-visited', 'You have NOT visited the question yet.'],
                    ['not-answered', 'You have NOT answered the question.'],
                    ['answered', 'You have answered the question. This will be evaluated.'],
                    ['marked', 'You have NOT answered the question but marked it for review.'],
                    ['answered-marked', 'You have answered the question and marked it for review. This will also be evaluated.'],
                  ].map(([s, text], i) => (
                    <li key={s} className="flex items-center gap-3"><Shape status={s} className="size-8 shrink-0">{i + 1}</Shape>{text}</li>
                  ))}
                </ul>
              </li>
              <li>To go to a question, click its number in the palette. Your answer is saved only when you click <b>Save &amp; Next</b> or <b>Mark for Review &amp; Next</b>.</li>
              <li>To change an answer, select another option. To remove it, click <b>Clear Response</b>.</li>
            </ol>
          ) : (
            <div className="space-y-4 text-sm">
              {preview.description && <p className="text-slate-600 dark:text-slate-300">{preview.description}</p>}
              <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl bg-slate-50 py-4 text-center dark:divide-slate-700 dark:bg-slate-800/50">
                {[['Questions', preview.total_qs], ['Maximum marks', preview.max_score], ['Duration', `${minutes} min`]].map(([l, v]) => (
                  <div key={l}><p className="text-xl font-semibold tabular-nums">{v ?? '—'}</p><p className="text-xs text-slate-500">{l}</p></div>
                ))}
              </div>
              {preview.is_negative_marking && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Negative marking applies: marks are deducted for wrong answers.</p>
              )}
              {preview.instructions?.code && <div className="rounded-lg border border-slate-200 p-4 whitespace-pre-wrap text-slate-700 dark:border-slate-700 dark:text-slate-300">{preview.instructions.code}</div>}
              <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <input type="checkbox" className="mt-0.5 size-4 accent-indigo-600" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                <span>I have read and understood the instructions. I agree that I am not carrying any prohibited material and that my answers are my own.</span>
              </label>
              {error && <p className="text-red-600">{error}</p>}
            </div>
          )}
          <div className="mt-6 flex justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {step === 2 ? <button className="btn-outline" onClick={() => setStep(1)}><Icon name="chevronLeft" className="size-4" /> Previous</button> : <span />}
            {step === 1 ? (
              <button className="btn" onClick={() => setStep(2)}>Next <Icon name="chevronRight" className="size-4" /></button>
            ) : (
              <button className="btn" disabled={!ack || starting} onClick={onBegin}>{starting ? 'Starting…' : 'I am ready to begin'}</button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

// ---------------------------------------------------------------- Console
export default function Exam() {
  const { testId } = useParams()
  const navigate = useNavigate()
  const [phase, setPhase] = useState('loading') // loading | error | instructions | exam
  const [loadError, setLoadError] = useState('')
  const [preview, setPreview] = useState(null)
  const [candidate, setCandidate] = useState('Student')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')

  const [exam, setExam] = useState(null)
  const [attempt, setAttempt] = useState(null)
  const [responses, setResponses] = useState({})
  const [index, setIndex] = useState(0)
  const [lang, setLang] = useState(null)
  const [natDraft, setNatDraft] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [deadline, setDeadline] = useState(null)
  const [spent, setSpent] = useState({}) // question_id -> seconds already counted
  const [enteredAt, setEnteredAt] = useState(null) // when the open question was opened
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paperOpen, setPaperOpen] = useState(false)
  const [instrOpen, setInstrOpen] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [timeUp, setTimeUp] = useState(false)
  const [saveWarning, setSaveWarning] = useState(false)

  const unsaved = useRef({}) // question_id -> latest payload not yet on the server
  const saveChain = useRef(Promise.resolve())
  const scroller = useRef(null)
  const autoSubmitted = useRef(false)
  const opened = useRef(false)

  // ---- load preview + candidate name
  useEffect(() => {
    getTestPreview(testId)
      .then((r) => {
        setPreview(r.results)
        document.title = `${r.results.test_name || 'Exam'} | Student`
        setPhase('instructions')
      })
      .catch((err) => {
        setLoadError(err.message || 'Could not load this test.')
        setPhase('error')
      })
    getProfile()
      .then((r) => {
        const p = r.profile || {}
        setCandidate(`${p.firstname || ''} ${p.lastname || ''}`.trim() || p.email || 'Student')
      })
      .catch(() => {})
  }, [testId])

  const questions = useMemo(() => {
    if (!exam) return []
    return (exam.sections || []).flatMap((s, sIdx) =>
      (s.questions || []).map((q) => ({ ...q, subjectIndex: sIdx, subjectName: s.subjects?.subject_name || `Subject ${sIdx + 1}` })),
    )
  }, [exam])
  const q = questions[index]

  // ---- saving: one at a time, in order; failures retried on the next flush
  const flushSaves = useCallback(() => {
    saveChain.current = saveChain.current.then(async () => {
      for (const qid of Object.keys(unsaved.current)) {
        const payload = unsaved.current[qid]
        try {
          await sendSave(payload, 3)
          if (unsaved.current[qid] === payload) delete unsaved.current[qid]
        } catch {
          // stays queued
        }
      }
      setSaveWarning(Object.keys(unsaved.current).length > 0)
    })
    return saveChain.current
  }, [])

  const queueSave = useCallback(
    (payload) => {
      unsaved.current[payload.question_id] = payload
      return flushSaves()
    },
    [flushSaves],
  )

  // ---- per-question time
  // Seconds on a question: what's been counted, plus the current viewing.
  const timeOn = useCallback(
    (qid, at) => (spent[qid] || 0) + (enteredAt && q?.question_id === qid ? Math.round((at - enteredAt) / 1000) : 0),
    [spent, enteredAt, q],
  )
  const foldTime = useCallback(() => {
    if (!q || enteredAt == null) return
    const t = timeOn(q.question_id, Date.now())
    setSpent((s) => ({ ...s, [q.question_id]: t }))
    setEnteredAt(null)
  }, [q, enteredAt, timeOn])

  // ---- navigation
  const goTo = useCallback(
    (i) => {
      if (i < 0 || i >= questions.length) return
      foldTime()
      const next = questions[i]
      if (!responses[next.question_id]) {
        // Opening a question turns it from "not visited" to "not answered",
        // and that visit is saved so it survives a refresh.
        const t = spent[next.question_id] || 0
        const entry = { value: null, status: 'skipped', time_spent: t }
        queueSave({ attempt_id: attempt._id, question_id: next.question_id, ...entry })
        setResponses((prev) => (prev[next.question_id] ? prev : { ...prev, [next.question_id]: entry }))
      }
      const v = responses[next.question_id]?.value
      setNatDraft(next.type === 'nat' && hasValue(v) ? String(v) : '')
      setEnteredAt(Date.now())
      setIndex(i)
      setPaletteOpen(false)
      if (i !== index) scroller.current?.scrollTo({ top: 0 })
    },
    [questions, responses, spent, foldTime, queueSave, attempt, index],
  )

  // ---- start
  async function begin() {
    setStarting(true)
    setStartError('')
    try {
      const r = await startTest(testId)
      const att = r.attempt
      const saved = att.responses || {}
      setSpent(Object.fromEntries(Object.entries(saved).filter(([, v]) => v.time_spent).map(([qid, v]) => [qid, v.time_spent])))
      let stored = null
      try {
        stored = parseInt(localStorage.getItem(deadlineKey(att._id)), 10)
      } catch {
        // private mode
      }
      const end = stored || Date.now() + (r.results.time_limit || 60) * 60 * 1000
      setDeadline(end)
      try {
        localStorage.setItem(deadlineKey(att._id), String(end))
      } catch {
        // private mode: the timer still runs for this page
      }
      setResponses(saved)
      setAttempt(att)
      setExam(r.results)
      setPhase('exam')
    } catch (err) {
      setStartError(err.message || 'Could not start this test.')
    } finally {
      setStarting(false)
    }
  }

  // First question once the paper is in.
  useEffect(() => {
    if (phase === 'exam' && questions.length && !opened.current) {
      opened.current = true
      goTo(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, questions.length])

  // ---- clock
  useEffect(() => {
    if (phase !== 'exam') return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [phase])

  const remaining = deadline ? Math.max(0, Math.floor((deadline - now) / 1000)) : 0

  // ---- answering
  const givenValue = () => {
    if (q.type === 'nat') return natDraft === '' ? null : parseFloat(natDraft)
    return responses[q.question_id]?.value ?? null
  }
  function persist(status) {
    const value = givenValue()
    const t = timeOn(q.question_id, Date.now())
    setResponses((prev) => ({ ...prev, [q.question_id]: { value, status, time_spent: t } }))
    queueSave({ attempt_id: attempt._id, question_id: q.question_id, value, status, time_spent: t })
  }
  const afterSave = () => index < questions.length - 1 && goTo(index + 1)
  function saveAndNext() {
    persist(hasValue(givenValue()) ? 'answered' : 'skipped')
    afterSave()
  }
  function markAndNext() {
    persist('marked_review')
    afterSave()
  }
  function clearResponse() {
    setNatDraft('')
    const t = timeOn(q.question_id, Date.now())
    setResponses((prev) => ({ ...prev, [q.question_id]: { value: null, status: 'skipped', time_spent: t } }))
    queueSave({ attempt_id: attempt._id, question_id: q.question_id, value: null, status: 'skipped', time_spent: t })
  }
  function selectOption(i) {
    setResponses((prev) => ({ ...prev, [q.question_id]: { ...prev[q.question_id], value: i, status: 'answered' } }))
  }

  // ---- submit
  const doSubmit = useCallback(
    async (auto) => {
      foldTime()
      setSubmitting(true)
      setSubmitError('')
      try {
        await flushSaves()
        if (Object.keys(unsaved.current).length) throw new Error('unsaved')
        await submitTest({ attempt_id: attempt._id, time_spent: 0 })
        try {
          localStorage.removeItem(deadlineKey(attempt._id))
        } catch {
          // ignore
        }
        navigate(`/student/results/${attempt._id}`, { replace: true })
      } catch (err) {
        setSubmitting(false)
        setSubmitError(
          err.message === 'unsaved'
            ? 'Some of your answers could not be saved yet. Check your connection and try again.'
            : auto
              ? 'Time is up, but the test could not be submitted. Check your connection and try again.'
              : 'Could not submit the test. Check your connection and try again.',
        )
      }
    },
    [attempt, flushSaves, foldTime, navigate],
  )

  useEffect(() => {
    if (phase === 'exam' && deadline && remaining <= 0 && !autoSubmitted.current) {
      autoSubmitted.current = true
      setTimeUp(true)
      setSubmitOpen(true)
      doSubmit(true)
    }
  }, [phase, deadline, remaining, doSubmit])

  // Leaving mid-test (back button, closing the tab) should be deliberate.
  useEffect(() => {
    if (phase !== 'exam') return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [phase])

  // ---------------------------------------------------------------- render
  if (phase === 'loading') return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading test…</div>
  if (phase === 'error')
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-md text-center">
          <Icon name="alert" className="mx-auto mb-3 size-10 text-red-500" />
          <p className="font-semibold">Couldn&apos;t open this test</p>
          <p className="mt-1 text-sm text-slate-500">{loadError}</p>
          <Link className="btn-outline mt-5" to="/student/tests">Back to tests</Link>
        </div>
      </div>
    )
  if (phase === 'instructions') return <Instructions preview={preview} onBegin={begin} starting={starting} error={startError} />
  if (!q) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">This test has no questions.</div>

  const sectionQs = questions.filter((x) => x.subjectIndex === q.subjectIndex)
  const posInSection = sectionQs.indexOf(q) + 1
  const counts = countStatuses(questions, responses)
  const langs = Object.keys(q.questionData || {})
  // The chosen language sticks across questions while the question has it.
  const shownLang = langs.includes(lang) ? lang : langs.includes('en') ? 'en' : exam.lang && langs.includes(exam.lang) ? exam.lang : langs[0]
  const block = q.questionData?.[shownLang] || Object.values(q.questionData || {})[0] || {}
  const saved = responses[q.question_id] || {}
  const low = remaining < 300

  const palette = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <span className="grid size-11 place-items-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800"><Icon name="user" /></span>
        <div className="min-w-0">
          <p className="text-xs text-slate-500">Candidate</p>
          <p className="truncate font-semibold">{candidate}</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-2 border-b border-slate-200 p-4 text-xs dark:border-slate-800">
        {LEGEND.map(([s, label]) => (
          <li key={s} className={`flex items-center gap-2 ${s === 'answered-marked' ? 'col-span-2' : ''}`}>
            <Shape status={s} className="size-7 text-xs">{counts[s]}</Shape>
            {label}
          </li>
        ))}
      </ul>
      <p className="px-4 pt-3 text-sm font-semibold">{q.subjectName}</p>
      <div className="grid flex-1 grid-cols-5 content-start gap-2 overflow-y-auto p-4">
        {sectionQs.map((x, i) => {
          const gi = questions.indexOf(x)
          return (
            <button key={x.question_id} onClick={() => goTo(gi)} aria-current={gi === index ? 'true' : undefined} title={`Time spent: ${mmss(timeOn(x.question_id, now))}`} className={`rounded-md ${gi === index ? 'outline-2 outline-offset-2 outline-indigo-500' : ''}`}>
              <Shape status={statusOf(responses[x.question_id])} className="size-10">{i + 1}</Shape>
            </button>
          )
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-slate-200 p-4 dark:border-slate-800">
        <button className="btn-outline btn-sm" onClick={() => setPaperOpen(true)}>Question paper</button>
        <button className="btn-outline btn-sm" onClick={() => setInstrOpen(true)}>Instructions</button>
        <button className="btn col-span-2" onClick={() => { setPaletteOpen(false); setSubmitOpen(true) }}>Submit test</button>
      </div>
    </div>
  )

  const unanswered = counts['not-answered'] + counts['not-visited'] + counts.marked

  return (
    <div className="fixed inset-0 flex flex-col bg-white dark:bg-slate-950">
      <header className="flex items-center gap-3 bg-slate-900 px-4 py-2.5 text-white">
        <Icon name="cap" className="size-5 shrink-0 text-indigo-300" />
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-base">{exam.test_name || 'Test'}</h1>
        <div className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${low ? 'animate-pulse bg-red-600' : 'bg-white/10'}`} role="timer" aria-label="Time left">
          <Icon name="clock" className="size-4" /> {mmss(remaining)}
        </div>
        <button className="btn-ghost text-white hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setPaletteOpen(true)} aria-label="Open question palette">
          <Icon name="list" className="size-4" />
          <span className="text-xs tabular-nums">{counts.answered + counts['answered-marked']}/{questions.length}</span>
        </button>
      </header>

      {/* Sections */}
      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900" aria-label="Sections">
        {exam.sections.map((s, i) => {
          const c = countStatuses(questions.filter((x) => x.subjectIndex === i), responses)
          const first = questions.findIndex((x) => x.subjectIndex === i)
          return (
            <button
              key={i}
              onClick={() => goTo(first)}
              title={`Answered: ${c.answered}\nNot answered: ${c['not-answered']}\nNot visited: ${c['not-visited']}\nMarked for review: ${c.marked}\nAnswered & marked: ${c['answered-marked']}`}
              className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${i === q.subjectIndex ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'}`}
            >
              {s.subjects?.subject_name || `Subject ${i + 1}`}
            </button>
          )
        })}
      </nav>

      <div className="flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-200 px-4 py-2 text-sm dark:border-slate-800">
            <span className="font-semibold">Question {posInSection}</span>
            <span className="rounded bg-slate-100 px-1.5 text-xs font-medium dark:bg-slate-800">{q.type === 'nat' ? 'NAT' : 'MCQ'}</span>
            <span className="text-slate-500">Marks <b className="text-emerald-600">+{q.marks}</b> / <b className="text-red-600">−{q.negative || 0}</b></span>
            <span className="text-slate-500 tabular-nums"><Icon name="clock" className="inline size-3.5" /> {mmss(timeOn(q.question_id, now))}</span>
            {langs.length > 1 && (
              <select className="select ml-auto py-1" value={shownLang || ''} onChange={(e) => setLang(e.target.value)} aria-label="Question language">
                {langs.map((l) => <option key={l} value={l}>{LANG_LABELS[l] || l.toUpperCase()}</option>)}
              </select>
            )}
          </div>

          <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {saveWarning && (
              <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                Some answers haven&apos;t reached the server yet. They&apos;ll be retried automatically; check your connection.
              </p>
            )}
            <RichHtml html={block.question} className="mb-6 text-base leading-relaxed text-slate-800 dark:text-slate-100" />
            {q.type === 'nat' ? (
              <input type="number" step="any" inputMode="decimal" className="input max-w-xs text-lg" placeholder="Enter your answer" aria-label="Your answer" value={natDraft} onChange={(e) => setNatDraft(e.target.value)} />
            ) : (
              <div className="space-y-2" role="radiogroup">
                {(block.options || []).map((o, i) => {
                  const on = Array.isArray(saved.value) ? saved.value.includes(i) : saved.value === i
                  return (
                    <label key={i} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition ${on ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'}`}>
                      <input type="radio" name={`opt-${q.question_id}`} className="mt-1 size-4 accent-indigo-600" checked={on} onChange={() => selectOption(i)} />
                      <span className="font-semibold text-slate-500">{LETTERS[i] || i + 1}.</span>
                      <RichHtml html={optionHtml(o)} className="min-w-0 flex-1" />
                    </label>
                  )
                })}
              </div>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <button className="btn-outline btn-sm" onClick={markAndNext}>Mark for review &amp; next</button>
            <button className="btn-outline btn-sm" onClick={clearResponse}>Clear response</button>
            <div className="ml-auto flex gap-2">
              <button className="btn-outline btn-sm" disabled={index === 0} onClick={() => goTo(index - 1)}><Icon name="chevronLeft" className="size-4" /> Back</button>
              <button className="btn btn-sm" onClick={saveAndNext}>Save &amp; next</button>
            </div>
          </footer>
        </section>

        <aside className="hidden w-80 shrink-0 border-l border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">{palette}</aside>
      </div>

      {paletteOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setPaletteOpen(false)} />
          <aside className="absolute inset-y-0 right-0 w-80 max-w-[90vw] bg-white shadow-xl dark:bg-slate-900">{palette}</aside>
        </div>
      )}

      <Modal open={paperOpen} onClose={() => setPaperOpen(false)} title="Question paper" size="lg">
        {exam.sections.map((s, sIdx) => (
          <div key={sIdx} className="mb-6">
            <h3 className="mb-3 rounded bg-slate-100 px-3 py-1.5 text-sm font-semibold dark:bg-slate-800">{s.subjects?.subject_name || `Subject ${sIdx + 1}`}</h3>
            {questions.filter((x) => x.subjectIndex === sIdx).map((x, i) => {
              const b = x.questionData?.[shownLang] || Object.values(x.questionData || {})[0] || {}
              return (
                <div key={x.question_id} className="mb-4 flex gap-3 border-b border-slate-100 pb-4 text-sm dark:border-slate-800">
                  <b className="shrink-0">Q.{i + 1}</b>
                  <RichHtml html={b.question} className="min-w-0 flex-1" />
                </div>
              )
            })}
          </div>
        ))}
      </Modal>

      <Modal open={instrOpen} onClose={() => setInstrOpen(false)} title="Instructions">
        <p className="text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-300">{preview?.instructions?.code || 'No instructions provided for this test.'}</p>
      </Modal>

      <Modal
        open={submitOpen}
        onClose={() => !timeUp && !submitting && setSubmitOpen(false)}
        title={timeUp ? 'Time is up' : 'Submit test?'}
        size="sm"
        footer={
          <>
            {!timeUp && <button className="btn-outline" disabled={submitting} onClick={() => setSubmitOpen(false)}>Keep working</button>}
            <button className="btn" disabled={submitting} onClick={() => doSubmit(timeUp)}>{submitting ? 'Submitting…' : submitError ? 'Try again' : 'Submit'}</button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-500">{timeUp ? 'Your test is being submitted.' : "You won't be able to change your answers after submitting."}</p>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          {[
            ['Total questions', questions.length],
            ['Answered', counts.answered + counts['answered-marked']],
            ['Not answered', counts['not-answered']],
            ['Marked for review', counts.marked],
            ['Not visited', counts['not-visited']],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="text-lg font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {unanswered > 0 && !timeUp && <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">{unanswered === 1 ? '1 question has' : `${unanswered} questions have`} no answer yet.</p>}
        {submitError && <p className="mt-3 text-sm text-red-600">{submitError}</p>}
      </Modal>
    </div>
  )
}
