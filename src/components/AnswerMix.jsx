// Proportional correct / wrong / skipped bar.
export default function AnswerMix({ correct = 0, wrong = 0, skipped = 0, className = 'h-2' }) {
  if (!correct && !wrong && !skipped) return null
  return (
    <div className={`flex overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 ${className}`} role="img" aria-label={`${correct} correct, ${wrong} wrong, ${skipped} skipped`}>
      {correct > 0 && <span className="bg-emerald-500" style={{ flex: correct }} />}
      {wrong > 0 && <span className="bg-red-500" style={{ flex: wrong }} />}
      {skipped > 0 && <span className="bg-slate-300 dark:bg-slate-600" style={{ flex: skipped }} />}
    </div>
  )
}
