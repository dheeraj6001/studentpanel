export default function Switch({ checked, onChange, label, onLabel = 'On', offLabel = 'Off', disabled }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="relative h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/50 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4 dark:bg-slate-600" />
      <span className={checked ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>{checked ? onLabel : offLabel}</span>
    </label>
  )
}
