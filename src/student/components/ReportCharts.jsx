import { useState } from 'react'

// Charts for the exam report. Plain SVG/HTML, no chart library.
// Status colours (correct / wrong / skipped) carry the result of a question;
// the categorical slots (you / average / topper) carry identity.
const C = {
  correct: '#10b981',
  wrong: '#ef4444',
  skipped: '#cbd5e1',
  you: '#257de0',
  average: '#f47230',
  topper: '#00b894',
  accuracy: '#6a4ce2',
  grid: '#e2e8f0',
}

const fmt = (v) => {
  const n = Number(v) || 0
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '')
}
const secs = (s) => {
  const v = Math.max(0, Math.round(Number(s) || 0))
  const m = Math.floor(v / 60)
  return m ? `${m}m ${String(v % 60).padStart(2, '0')}s` : `${v}s`
}
const STATUS_LABEL = { correct: 'Correct', wrong: 'Wrong', skipped: 'Not attempted', unknown: 'Unavailable' }

// A small hover card positioned inside a `relative` parent.
function Tip({ tip }) {
  if (!tip) return null
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs whitespace-nowrap shadow-lg print:hidden"
      style={{ left: tip.x, top: tip.y - 8 }}
    >
      {tip.title && <p className="mb-1 font-semibold text-slate-900">{tip.title}</p>}
      {tip.rows.map(([k, v, color]) => (
        <p key={k} className="flex items-center gap-2 text-slate-600">
          {color && <span className="size-2 rounded-full" style={{ background: color }} />}
          <span>{k}</span>
          <span className="ml-auto pl-3 font-semibold text-slate-900 tabular-nums">{v}</span>
        </p>
      ))}
    </div>
  )
}

// Position a tip relative to the chart container from a mouse event.
const tipAt = (e, rest) => {
  const box = e.currentTarget.closest('[data-chart]').getBoundingClientRect()
  return { x: e.clientX - box.left, y: e.clientY - box.top, ...rest }
}

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: color }} /> {label}
        </span>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ answer donut
export function AnswerDonut({ counts }) {
  const [tip, setTip] = useState(null)
  const total = counts.total || counts.correct + counts.wrong + counts.skipped || 0
  const parts = ['correct', 'wrong', 'skipped'].map((k) => ({ k, v: counts[k] || 0 })).filter((p) => p.v > 0)
  const r = 50
  const circ = 2 * Math.PI * r
  const gap = parts.length > 1 ? 2 : 0
  let offset = 0
  return (
    <div data-chart className="relative flex flex-col items-center gap-3">
      <div className="relative size-44">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`Correct ${counts.correct}, wrong ${counts.wrong}, not attempted ${counts.skipped}`}>
          <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {parts.map((p) => {
            const len = (p.v / total) * circ
            const seg = (
              <circle
                key={p.k}
                cx="60" cy="60" r={r} fill="none" stroke={C[p.k]} strokeWidth="14"
                strokeDasharray={`${Math.max(0, len - gap)} ${circ}`} strokeDashoffset={-offset}
                className="cursor-pointer transition-opacity hover:opacity-80"
                onMouseMove={(e) => setTip(tipAt(e, { rows: [[STATUS_LABEL[p.k], `${p.v} (${Math.round((p.v / total) * 100)}%)`, C[p.k]]] }))}
                onMouseLeave={() => setTip(null)}
              />
            )
            offset += len
            return seg
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-2xl font-semibold text-slate-900 tabular-nums">{counts.correct + counts.wrong}<span className="text-base font-normal text-slate-400">/{total}</span></p>
            <p className="text-xs text-slate-500">attempted</p>
          </div>
        </div>
      </div>
      <Legend items={[[`Correct ${counts.correct}`, C.correct], [`Wrong ${counts.wrong}`, C.wrong], [`Not attempted ${counts.skipped}`, C.skipped]]} />
      <Tip tip={tip} />
    </div>
  )
}

// ---------------------------------------------- running score per question
// Cumulative marks after each question, with the pass mark as a reference.
export function ScoreProgress({ questions, passScore, maxScore }) {
  const [hover, setHover] = useState(null)
  if (!questions.length) return null
  const pts = questions.reduce((acc, q) => {
    const awarded = Number(q.awarded) || 0
    const prev = acc.length ? acc[acc.length - 1].total : 0
    return [...acc, { n: q.n, status: q.status, awarded, total: Math.round((prev + awarded) * 100) / 100 }]
  }, [])
  const W = 600
  const H = 220
  const P = { l: 36, r: 12, t: 12, b: 26 }
  const hi = Math.max(passScore || 0, maxScore || 0, ...pts.map((p) => p.total), 1)
  const lo = Math.min(0, ...pts.map((p) => p.total))
  const x = (i) => P.l + (pts.length === 1 ? (W - P.l - P.r) / 2 : (i / (pts.length - 1)) * (W - P.l - P.r))
  const y = (v) => P.t + ((hi - v) / (hi - lo)) * (H - P.t - P.b)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')
  const ticks = [lo, 0, passScore, hi].filter((v, i, a) => v != null && a.indexOf(v) === i).sort((a, b) => a - b)
  const every = Math.ceil(pts.length / 12)
  const h = hover != null ? pts[hover] : null

  return (
    <div data-chart className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Running score after each question">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={C.grid} strokeWidth="1" strokeDasharray={v === passScore && v !== 0 ? '4 4' : undefined} />
            <text x={P.l - 6} y={y(v)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[10px] tabular-nums">{fmt(v)}</text>
          </g>
        ))}
        {passScore > 0 && (
          <text x={W - P.r} y={y(passScore) - 5} textAnchor="end" className="fill-slate-500 text-[10px]">Pass mark {fmt(passScore)}</text>
        )}
        <path d={path} fill="none" stroke={C.you} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          (i % every === 0 || i === pts.length - 1) && (
            <text key={p.n} x={x(i)} y={H - 8} textAnchor="middle" className="fill-slate-400 text-[10px]">Q{p.n}</text>
          )
        ))}
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#94a3b8" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(h.total)} r="5" fill={C[h.status] || C.you} stroke="#fff" strokeWidth="2" />
          </g>
        )}
        {pts.map((p, i) => {
          const half = pts.length > 1 ? (W - P.l - P.r) / (pts.length - 1) / 2 : (W - P.l - P.r) / 2
          return (
            <rect
              key={p.n} x={x(i) - half} y={P.t} width={half * 2} height={H - P.t - P.b} fill="transparent"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            />
          )
        })}
      </svg>
      {h && (
        <Tip
          tip={{
            x: `${(x(hover) / W) * 100}%`,
            y: 70,
            title: `After Q${h.n}`,
            rows: [
              ['Result', STATUS_LABEL[h.status] || '—', C[h.status]],
              ['Marks on this question', h.awarded > 0 ? `+${fmt(h.awarded)}` : fmt(h.awarded)],
              ['Running score', fmt(h.total)],
            ],
          }}
        />
      )}
    </div>
  )
}

// ----------------------------------------------------- time per question
export function TimeColumns({ questions, avg }) {
  const [tip, setTip] = useState(null)
  if (!questions.length) return null
  const max = Math.max(...questions.map((q) => Number(q.time_seconds) || 0), 1)
  const every = Math.ceil(questions.length / 15)
  return (
    <div data-chart className="relative">
      <div className="flex gap-2">
        <div className="flex h-44 flex-col justify-between py-0 text-right text-[10px] text-slate-400 tabular-nums">
          <span>{secs(max)}</span>
          <span>0s</span>
        </div>
        <div className="relative flex-1">
          <div className="relative flex h-44 items-end gap-0.5 border-b border-slate-200">
            {avg > 0 && (
              <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-400" style={{ bottom: `${(avg / max) * 100}%` }}>
                <span className="absolute -top-4 right-0 bg-white px-1 text-[10px] text-slate-500">avg {secs(avg)}</span>
              </div>
            )}
            {questions.map((q) => {
              const v = Number(q.time_seconds) || 0
              return (
                <div
                  key={q.n}
                  className="flex h-full min-w-0 flex-1 cursor-pointer items-end hover:opacity-80"
                  onMouseMove={(e) => setTip(tipAt(e, { title: `Q${q.n}${q.subject_name ? ` · ${q.subject_name}` : ''}`, rows: [['Result', STATUS_LABEL[q.status] || '—', C[q.status]], ['Time', secs(v)]] }))}
                  onMouseLeave={() => setTip(null)}
                >
                  <div className="w-full rounded-t" style={{ height: `${Math.max(v ? 2 : 0, (v / max) * 100)}%`, background: C[q.status] || C.skipped }} />
                </div>
              )
            })}
          </div>
          <div className="mt-1 flex gap-0.5 text-[10px] text-slate-400">
            {questions.map((q, i) => (
              <span key={q.n} className="min-w-0 flex-1 text-center">{i % every === 0 ? q.n : ''}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3">
        <Legend items={[['Correct', C.correct], ['Wrong', C.wrong], ['Not attempted', C.skipped]]} />
      </div>
      <Tip tip={tip} />
    </div>
  )
}

// ---------------------------------------- subject comparison (percentages)
// One group per subject; every series is a percentage of that subject's marks.
export function SubjectChart({ subjects, compare }) {
  const [tip, setTip] = useState(null)
  const pctOf = (v, max) => (v == null || !max ? null : Math.round((Number(v) / max) * 100))
  const series = [
    ['Your score', C.you, (s) => s.pct],
    ['Accuracy', C.accuracy, (s) => s.accuracy],
    ...(compare ? [['Average', C.average, (s) => pctOf(s.others_avg, s.max)], ['Topper', C.topper, (s) => pctOf(s.top, s.max)]] : []),
  ]
  return (
    <div data-chart className="relative space-y-4">
      <Legend items={series.map(([l, c]) => [l, c])} />
      {subjects.map((s) => (
        <div key={s.id}>
          <p className="mb-1.5 text-sm font-medium text-slate-800">{s.name}</p>
          <div className="space-y-0.5">
            {series.map(([label, color, get]) => {
              const v = get(s)
              const w = v == null ? 0 : Math.max(0, Math.min(100, v))
              return (
                <div
                  key={label} className="flex items-center gap-2"
                  onMouseMove={(e) => setTip(tipAt(e, { title: s.name, rows: [[label, v == null ? '—' : `${v}%`, color]] }))}
                  onMouseLeave={() => setTip(null)}
                >
                  <div className="h-3 flex-1 rounded-r bg-slate-50">
                    <div className="h-full rounded-r" style={{ width: `${w}%`, background: color }} />
                  </div>
                  <span className="w-11 text-right text-xs text-slate-600 tabular-nums">{v == null ? '—' : `${v}%`}</span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
      <div className="flex justify-between pr-[3.25rem] text-[10px] text-slate-400"><span>0%</span><span>50%</span><span>100%</span></div>
      <Tip tip={tip} />
    </div>
  )
}

// --------------------------------------------- result split by difficulty
const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export function DifficultyChart({ levels }) {
  const [tip, setTip] = useState(null)
  return (
    <div data-chart className="relative space-y-3">
      {levels.map((l) => (
        <div key={l.level} className="flex items-center gap-3 text-sm">
          <span className="w-16 shrink-0 text-slate-700">{LEVEL[l.level] || l.level}</span>
          <div className="flex h-5 flex-1 gap-0.5 overflow-hidden rounded">
            {['correct', 'wrong', 'skipped'].map((k) => l[k] > 0 && (
              <div
                key={k} className="h-full cursor-pointer hover:opacity-80" style={{ flexGrow: l[k], background: C[k] }}
                onMouseMove={(e) => setTip(tipAt(e, { title: `${LEVEL[l.level] || l.level} questions`, rows: [[STATUS_LABEL[k], `${l[k]} of ${l.total}`, C[k]]] }))}
                onMouseLeave={() => setTip(null)}
              />
            ))}
          </div>
          <span className="w-24 shrink-0 text-right text-xs text-slate-600 tabular-nums">{l.accuracy == null ? '—' : `${l.accuracy}% accuracy`}</span>
        </div>
      ))}
      <Legend items={[['Correct', C.correct], ['Wrong', C.wrong], ['Not attempted', C.skipped]]} />
      <Tip tip={tip} />
    </div>
  )
}

// ------------------------------------------- you vs average vs topper
export function CompareColumns({ you, average, top, max }) {
  const [tip, setTip] = useState(null)
  const bars = [['You', you, C.you], ['Average', average, C.average], ['Topper', top, C.topper]]
  const hi = Math.max(Number(max) || 0, ...bars.map((b) => Number(b[1]) || 0), 1)
  return (
    <div data-chart className="relative">
      <div className="flex h-44 items-end justify-around gap-6 border-b border-slate-200 px-4">
        {bars.map(([label, v, color]) => {
          const n = Math.max(0, Number(v) || 0)
          return (
            <div
              key={label} className="flex h-full w-16 flex-col items-center justify-end"
              onMouseMove={(e) => setTip(tipAt(e, { rows: [[label, `${fmt(v)} / ${fmt(max)}`, color]] }))}
              onMouseLeave={() => setTip(null)}
            >
              <span className="mb-1 text-xs font-semibold text-slate-900 tabular-nums">{fmt(v)}</span>
              <div className="w-full rounded-t" style={{ height: `${(n / hi) * 100}%`, background: color }} />
            </div>
          )
        })}
      </div>
      <div className="mt-1.5 flex justify-around gap-6 px-4 text-xs text-slate-600">
        {bars.map(([label]) => <span key={label} className="w-16 text-center">{label}</span>)}
      </div>
      <Tip tip={tip} />
    </div>
  )
}
