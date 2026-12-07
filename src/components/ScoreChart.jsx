// Score-per-test column chart (0–100%), coloured by pass/fail, with a
// dashed average line. points: [{ name, pct, passed, date }] oldest first.
export default function ScoreChart({ points, height = 180 }) {
  if (!points?.length) return null
  const avg = points.reduce((s, p) => s + (p.pct || 0), 0) / points.length
  return (
    <div>
      <div className="relative flex items-end gap-1.5 sm:gap-2.5" style={{ height }} role="img" aria-label={`Scores for the last ${points.length} tests, average ${Math.round(avg)}%`}>
        {[25, 50, 75, 100].map((g) => (
          <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-slate-100 dark:border-slate-800" style={{ bottom: `${g}%` }}>
            <span className="absolute -top-2 -left-1 -translate-x-full text-[10px] text-slate-400 tabular-nums">{g}</span>
          </div>
        ))}
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-indigo-400/70" style={{ bottom: `${avg}%` }}>
          <span className="absolute -top-5 right-0 rounded bg-indigo-50 px-1.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
            avg {Math.round(avg)}%
          </span>
        </div>
        {points.map((p, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end justify-center">
            <div
              className={`w-full max-w-10 rounded-t-md transition-all ${p.passed ? 'bg-emerald-500/85 group-hover:bg-emerald-500' : 'bg-red-500/80 group-hover:bg-red-500'}`}
              style={{ height: `${Math.max(2, p.pct || 0)}%` }}
            />
            <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max max-w-48 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block">
              <p className="truncate font-medium">{p.name}</p>
              <p className="text-slate-300">
                {p.pct}% · {p.passed ? 'Passed' : 'Below pass mark'}
                {p.date ? ` · ${p.date}` : ''}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {points.map((p, i) => (
          <span key={i} className="flex-1 truncate text-center text-[10px] text-slate-400">{p.date}</span>
        ))}
      </div>
    </div>
  )
}
