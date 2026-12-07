import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { questions as api } from '../api'
import { useListState } from '../useListState'
import Drawer from '../../components/Drawer'
import { ActiveFilters, SearchInput, StatButton } from '../../components/Filters'
import Icon from '../../components/Icon'
import ListFooter from '../../components/ListFooter'
import Modal from '../../components/Modal'
import RichHtml from '../../components/RichHtml'
import { Badge, Notice, PageHeader } from '../../components/Status'
import { useToast } from '../../components/Toast'
import { fmtDay, fmtNum } from '../../utils/format'

const LETTERS = 'abcdefgh'
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
const DIFF = { easy: 'ok', medium: 'warn', hard: 'bad' }

function QuestionCard({ q, n, onInstitute, onEdit, onDelete }) {
  const langs = Object.keys(q.languages || {})
  const [lang, setLang] = useState(langs.includes('en') ? 'en' : langs[0])
  const [solOpen, setSolOpen] = useState(false)
  const block = q.languages?.[lang] || { question: '', options: [], solution: '' }
  const solution = block.solution || q.answer_text
  return (
    <article className="card">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm font-semibold text-slate-400">#{fmtNum(n)}</span>
        <Badge tone="info">{q.type_label}</Badge>
        {q.difficulty && <Badge tone={DIFF[q.difficulty]}>{cap(q.difficulty)}</Badge>}
        {q.marks?.positive != null && <Badge>+{q.marks.positive}{q.marks.negative ? ` / −${q.marks.negative}` : ''}</Badge>}
        {q.subject && <Badge>{q.subject}</Badge>}
        {q.institute && (
          <button className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-slate-600 hover:bg-indigo-50 dark:text-slate-300 dark:hover:bg-indigo-500/10" onClick={onInstitute} title={`Show only ${q.institute}'s questions`}>
            <Icon name="building" className="size-3.5" /> {q.institute}
          </button>
        )}
        {q.missing_answer && <Badge tone="bad">No answer set</Badge>}
        <span className="ml-auto flex items-center gap-1">
          {langs.length > 1 && (
            <span className="mr-1 inline-flex rounded-md bg-slate-100 p-0.5 text-xs dark:bg-slate-800" role="group" aria-label="Language">
              {langs.map((l) => (
                <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)} className={`rounded px-2 py-0.5 uppercase ${l === lang ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`}>{l}</button>
              ))}
            </span>
          )}
          <button className="btn-ghost" onClick={onEdit} title="Edit marks & difficulty" aria-label="Edit"><Icon name="edit" className="size-4" /></button>
          <button className="btn-ghost text-red-600" onClick={onDelete} title="Delete" aria-label="Delete"><Icon name="trash" className="size-4" /></button>
        </span>
      </div>
      {block.question ? <RichHtml html={block.question} className="text-slate-800 dark:text-slate-200" /> : <p className="text-sm text-slate-400">No question text</p>}
      {block.options?.length > 0 && (
        <ol className="mt-3 space-y-1.5">
          {block.options.map((o, i) => {
            const correct = q.answer_indexes.includes(i)
            return (
              <li key={i} className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${correct ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10' : 'border-slate-100 dark:border-slate-800'}`}>
                <span className="font-semibold text-slate-400">{LETTERS[i] || i + 1}</span>
                <RichHtml html={o} className="min-w-0 flex-1" />
                {correct && <Icon name="checkCircle" className="size-4.5 shrink-0 text-emerald-600" />}
              </li>
            )
          })}
        </ol>
      )}
      {q.type === 'nat' && (
        q.answer_value != null
          ? <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400"><Icon name="check" className="inline size-4" /> Answer: <b>{q.answer_value}</b></p>
          : <p className="mt-3 text-sm text-red-600">No answer value set</p>
      )}
      {q.type !== 'nat' && q.missing_answer && <p className="mt-3 text-sm text-red-600">No correct option marked</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
        {q.tags.map((t) => <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{t}</span>)}
        {q.created_at && <span>Added {fmtDay(q.created_at)}</span>}
        {solution ? (
          <button className="link ml-auto text-xs" aria-expanded={solOpen} onClick={() => setSolOpen(!solOpen)}>
            {solOpen ? 'Hide' : 'Show'} solution <Icon name="chevronDown" className={`size-3.5 transition ${solOpen ? 'rotate-180' : ''}`} />
          </button>
        ) : <span className="ml-auto">No solution</span>}
      </div>
      {solution && solOpen && <RichHtml html={solution} className="mt-3 rounded-lg bg-amber-50/60 p-3 text-sm dark:bg-amber-500/5" />}
    </article>
  )
}

function EditForm({ q, onSaved, onCancel }) {
  const [pos, setPos] = useState(q.marks?.positive ?? '')
  const [neg, setNeg] = useState(q.marks?.negative ?? '')
  const [diff, setDiff] = useState(q.difficulty || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const langs = Object.keys(q.languages || {})
  const block = q.languages?.[langs.includes('en') ? 'en' : langs[0]] || {}

  async function submit(e) {
    e.preventDefault()
    if (pos === '' || Number(pos) < 0 || (neg !== '' && Number(neg) < 0)) return setError('Enter marks of 0 or more for a correct answer, and 0 or more for a wrong one.')
    setBusy(true)
    try {
      const marks = { positive: Number(pos), negative: neg === '' ? 0 : Number(neg) }
      await api.update(q._id, { marks, difficulty: diff || null })
      onSaved({ marks, ...(diff ? { difficulty: diff } : {}) }, diff && diff !== q.difficulty)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="max-h-48 overflow-y-auto rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-800/50">
        {block.question ? <RichHtml html={block.question} /> : <span className="text-slate-400">No question text</span>}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <label className="field">Marks for correct<input className="input" type="number" min="0" step="any" value={pos} onChange={(e) => setPos(e.target.value)} autoFocus /></label>
        <label className="field">Marks deducted if wrong<input className="input" type="number" min="0" step="any" value={neg} onChange={(e) => setNeg(e.target.value)} /></label>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Difficulty</legend>
        <div className="flex gap-2">
          {['easy', 'medium', 'hard'].map((d) => (
            <label key={d} className={`chip cursor-pointer ${diff === d ? 'chip-on' : 'chip-off'}`}>
              <input type="radio" className="sr-only" name="difficulty" value={d} checked={diff === d} onChange={() => setDiff(d)} />
              {cap(d)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

export default function Questions() {
  const toast = useToast()
  const L = useListState(api.list, { search: '', type: '', difficulty: '', answer: new URLSearchParams(window.location.search).get('answer') || '', sort: 'newest' })
  const { filters, setFilter, list } = L
  const insts = useApi(() => api.institutes().then((d) => d.results || []).catch(() => []))
  const stats = useApi(() => api.stats({ institute: filters.institute || undefined }).then((d) => d.stats).catch(() => null), [filters.institute])
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const s = stats.data
  const inst = (insts.data || []).find((i) => i._id === filters.institute)
  const offset = (L.page - 1) * L.size

  async function doDelete() {
    const q = deleting
    setDeleting(null)
    try {
      await api.remove(q._id)
      toast('Question deleted')
      L.afterRemove()
      stats.reload()
    } catch (e) {
      toast(e.message, 'bad')
    }
  }

  return (
    <>
      <PageHeader title="Questions" subtitle="Every institute's question bank" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatButton icon="help" value={s && fmtNum(s.total)} label="Questions" />
        <StatButton icon="plus" tone="bg-sky-50 text-sky-600 dark:bg-sky-500/10" value={s && fmtNum(s.new_this_month)} label="New this month" />
        <StatButton icon="alert" tone="bg-red-50 text-red-600 dark:bg-red-500/10" value={s && fmtNum(s.missing_answer)} label="Without an answer" active={filters.answer === 'missing'} onClick={() => setFilter('answer', filters.answer === 'missing' ? '' : 'missing')} />
        <StatButton icon="building" tone="bg-violet-50 text-violet-600 dark:bg-violet-500/10" value={s && fmtNum(s.institutes)} label="Institutes" />
      </div>

      {s && (
        <div className="mb-4 flex gap-1.5 overflow-x-auto" role="tablist">
          {[{ key: '', label: 'All types', count: s.total }, ...s.types].map((t) => (
            <button key={t.key} role="tab" aria-selected={filters.type === t.key} className={`chip shrink-0 ${filters.type === t.key ? 'chip-on' : 'chip-off'}`} onClick={() => setFilter('type', t.key)}>
              {t.label} <span className="opacity-70">{fmtNum(t.count)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="card mb-4 flex flex-col gap-2 p-4 lg:flex-row lg:flex-wrap">
        <SearchInput value={filters.search} onChange={(v) => setFilter('search', v)} placeholder="Search question text" delay={350} />
        <select className="select" value={filters.institute} onChange={(e) => setFilter('institute', e.target.value)} aria-label="Institute">
          <option value="">All institutes</option>
          {(insts.data || []).map((i) => <option key={i._id} value={i._id}>{i.name}{i.site_url ? ` · ${i.site_url}` : ''} ({fmtNum(i.questions)})</option>)}
        </select>
        <select className="select" value={filters.difficulty} onChange={(e) => setFilter('difficulty', e.target.value)} aria-label="Difficulty">
          <option value="">All difficulties</option>
          {(s?.difficulties || []).map((d) => <option key={d.key} value={d.key}>{d.label} ({fmtNum(d.count)})</option>)}
        </select>
        <select className="select" value={filters.answer} onChange={(e) => setFilter('answer', e.target.value)} aria-label="Answer">
          <option value="">Any answer</option>
          <option value="set">Answer set</option>
          <option value="missing">No answer set</option>
        </select>
        <select className="select lg:ml-auto" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
      <ActiveFilters
        items={[
          inst && { key: 'i', label: inst.name, onClear: () => setFilter('institute', '') },
          filters.type && s && { key: 't', label: (s.types.find((t) => t.key === filters.type) || {}).label || filters.type, onClear: () => setFilter('type', '') },
          filters.difficulty && { key: 'd', label: cap(filters.difficulty), onClear: () => setFilter('difficulty', '') },
          filters.answer && { key: 'a', label: filters.answer === 'missing' ? 'No answer set' : 'Answer set', onClear: () => setFilter('answer', '') },
          filters.search && { key: 'q', label: `“${filters.search}”`, onClear: () => setFilter('search', '') },
        ]}
      />

      {list.loading ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="card h-40 animate-pulse" />)}</div>
      ) : list.error ? (
        <Notice tone="bad">{list.error}</Notice>
      ) : !list.rows.length ? (
        <p className="card py-12 text-center text-sm text-slate-500">{Object.entries(filters).some(([k, v]) => v && k !== 'sort') ? 'No questions match these filters.' : 'No questions yet.'}</p>
      ) : (
        <div className="space-y-4">
          {list.rows.map((q, i) => (
            <QuestionCard key={q._id} q={q} n={offset + i + 1} onInstitute={() => setFilter('institute', q.institute_id)} onEdit={() => setEditing(q)} onDelete={() => setDeleting(q)} />
          ))}
        </div>
      )}
      <div className="card mt-4 p-0">
        <ListFooter page={L.page} size={L.size} total={list.total} onPage={(p) => { L.setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }} onSize={L.setSize} />
      </div>

      <Drawer open={!!editing} onClose={() => setEditing(null)} title="Edit question" subtitle={editing && [editing.type_label, editing.institute].filter(Boolean).join(' · ')}>
        {editing && (
          <EditForm
            q={editing}
            onCancel={() => setEditing(null)}
            onSaved={(patch, diffChanged) => {
              L.setRows((rows) => rows.map((r) => (r._id === editing._id ? { ...r, ...patch } : r)))
              setEditing(null)
              toast('Question updated')
              if (diffChanged) stats.reload()
            }}
          />
        )}
      </Drawer>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete question?" size="sm" footer={<><button className="btn-outline" onClick={() => setDeleting(null)}>Cancel</button><button className="btn-danger" onClick={doDelete}>Delete</button></>}>
        <p className="text-sm text-slate-600 dark:text-slate-300">It is removed from the institute&apos;s question bank and cannot be undone.</p>
      </Modal>
    </>
  )
}
