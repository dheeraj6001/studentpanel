// Topics: the leaf level of the question-bank syllabus tree (exam -> subject -> chapter -> topic).
// Backend: topicTreeController.py (/api/admin/topic-tree), MongoDB collection `topics`.
//   GET    /?level=&parentId=&under=   list (under = anywhere below that node)
//   POST   / {name, level, parentId}    PUT /{id} {name}    DELETE /{id}
import { Hash, Pencil, Plus, Trash2 } from 'lucide-react'
import { ChevronRight, FolderTree } from 'lucide-react'
import { useMemo, useState } from 'react'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, FormModal, LoadError, PageNotice } from '../components/dialogs'
import { Button, Card, EmptyState, Field, IconButton, Input, PageHeader, SearchInput, Segmented, Select, Table, Textarea, Toolbar, cx } from '../components/ui'
import { plural } from '../lib/format'

// Keep nodes whose name (or a descendant's) matches q.
function filterTree(nodes, q) {
  if (!q) return nodes
  return nodes.flatMap((n) => {
    const kids = filterTree(n.children, q)
    return n.name.toLowerCase().includes(q) || kids.length ? [{ ...n, children: n.name.toLowerCase().includes(q) ? n.children : kids }] : []
  })
}

const TREE = '/api/admin/topic-tree/'
const PAGE_SIZES = [10, 20, 50, 100]
const opts = (rows, all) => [{ value: '', label: all }, ...rows.map((r) => ({ value: r._id, label: r.name }))]

/** Add one or many topics (one per line) under a chapter. */
function AddTopicsModal({ exams, subjects, chapters, preset, onClose, onSaved }) {
  const [exam, setExam] = useState(preset.exam)
  const [subject, setSubject] = useState(preset.subject)
  const [chapter, setChapter] = useState(preset.chapter)
  const [names, setNames] = useState('')
  const subjectRows = subjects.filter((s) => s.parentId === exam)
  const chapterRows = chapters.filter((c) => c.parentId === subject)

  async function submit() {
    if (!chapter) throw new Error('Choose a chapter.')
    const list = [...new Set(names.split('\n').map((n) => n.trim()).filter(Boolean))]
    if (!list.length) throw new Error('Enter at least one topic name.')
    const failed = []
    for (const name of list) {
      try {
        await request(TREE, { method: 'POST', body: { name, level: 'topic', parentId: chapter } })
      } catch (err) {
        failed.push(`${name}: ${err.message}`)
      }
    }
    const added = list.length - failed.length
    if (failed.length && !added) throw new Error(failed.join('\n'))
    onSaved(failed.length ? `${plural(added, 'topic')} added. Not added:\n${failed.join('\n')}` : `${plural(added, 'topic')} added.`, failed.length ? 'error' : 'success')
  }

  return (
    <FormModal title="Add topics" submitLabel="Add" onSubmit={submit} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Exam" required><Select value={exam} onChange={(e) => { setExam(e.target.value); setSubject(''); setChapter('') }} options={opts(exams, 'Choose…')} /></Field>
        <Field label="Subject" required><Select value={subject} disabled={!exam} onChange={(e) => { setSubject(e.target.value); setChapter('') }} options={opts(subjectRows, 'Choose…')} /></Field>
        <Field label="Chapter" required><Select value={chapter} disabled={!subject} onChange={(e) => setChapter(e.target.value)} options={opts(chapterRows, 'Choose…')} /></Field>
      </div>
      <Field label="Topic names" hint="One per line to add several at once" required>
        <Textarea rows={5} value={names} onChange={(e) => setNames(e.target.value)} placeholder={'SI units and dimensions\nErrors in measurement'} autoFocus />
      </Field>
    </FormModal>
  )
}

/** Add an exam, subject or chapter under `parent` (tree view). Topics use AddTopicsModal. */
function AddNodeModal({ level, parent, onClose, onSaved }) {
  const [name, setName] = useState('')
  return (
    <FormModal
      title={`Add ${level}`}
      size="sm"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) throw new Error('Enter a name.')
        await request(TREE, { method: 'POST', body: { name: name.trim(), level, parentId: parent?._id || null } })
        onSaved(`${level[0].toUpperCase()}${level.slice(1)} added.`)
      }}
    >
      {parent && <p className="text-sm text-ink-2">Under <b>{parent.name}</b></p>}
      <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
    </FormModal>
  )
}

function RenameModal({ topic, onClose, onSaved }) {
  const [name, setName] = useState(topic.name)
  const what = topic.level || 'topic'
  return (
    <FormModal
      title={`Rename ${what}`}
      size="sm"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) throw new Error('Enter a name.')
        await request(`${TREE}${topic._id}`, { method: 'PUT', body: { name: name.trim() } })
        onSaved(`${what[0].toUpperCase()}${what.slice(1)} renamed.`)
      }}
    >
      <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
    </FormModal>
  )
}

const count = (n) => n.children.reduce((k, c) => k + 1 + count(c), 0)

/** One column of vertical tabs (exams, subjects or chapters). */
function VTabs({ title, level, items, value, onChange, onAdd, onEdit, onDelete, parentMissing }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <span className="text-xs font-bold tracking-wide text-ink-2 uppercase">{title} <span className="font-semibold normal-case">({items.length})</span></span>
        {!parentMissing && <IconButton icon={Plus} label={`Add ${level}`} tone="brand" onClick={onAdd} />}
      </div>
      <div className="max-h-64 overflow-y-auto p-1.5 lg:max-h-[68vh]" role="tablist" aria-orientation="vertical" aria-label={title}>
        {parentMissing ? (
          <p className="px-2 py-6 text-center text-xs text-ink-2">Choose on the left first.</p>
        ) : items.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-ink-2">None yet.</p>
        ) : (
          items.map((n) => {
            const on = n._id === value
            return (
              <div key={n._id} className={cx('group flex items-center rounded-lg border-l-[3px] transition', on ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-page')}>
                <button type="button" role="tab" aria-selected={on} onClick={() => onChange(n._id)} className={cx('flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-sm', on ? 'font-semibold text-brand' : 'text-ink')}>
                  <span className="min-w-0 flex-1 truncate" title={n.name}>{n.name}</span>
                  <span className={cx('shrink-0 text-[11px] tabular-nums', on ? 'text-brand' : 'text-ink-2')}>{n.children.length}</span>
                  {on && <ChevronRight className="size-3.5 shrink-0" />}
                </button>
                <span className="hidden shrink-0 pr-1 group-hover:flex group-focus-within:flex">
                  <IconButton icon={Pencil} label="Rename" onClick={() => onEdit(n)} />
                  <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => onDelete(n)} />
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export function TopicsPage() {
  const [exam, setExam] = useState('')
  const [subject, setSubject] = useState('')
  const [chapter, setChapter] = useState('')
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [modal, setModal] = useState(null) // {add, preset?} | {addNode: {level, parent}} | {rename: node} | {del: node}
  const [view, setView] = useState('Tabs')
  const [notice, setNotice] = useState(null)

  // One request: the whole tree. Both views, the filters and the path column are derived from it
  // locally (it used to be 5 requests that downloaded every node twice).
  const treeRes = useApi(`${TREE}tree`)
  const fullTree = useMemo(() => (Array.isArray(treeRes.stale) ? treeRes.stale : []), [treeRes.stale])
  const byLevel = useMemo(() => {
    const out = { exam: [], subject: [], chapter: [], topic: [] }
    const walk = (nodes) => nodes.forEach((n) => { out[n.level]?.push(n); walk(n.children) })
    walk(fullTree)
    return out
  }, [fullTree])
  const { exam: exams, subject: subjects, chapter: chapters } = byLevel

  // Topics: narrowest filter wins.
  const topics = useMemo(() => {
    if (chapter) return byLevel.topic.filter((t) => t.parentId === chapter)
    const under = subject || exam
    return under ? byLevel.topic.filter((t) => t.ancestors.includes(under)) : byLevel.topic
  }, [byLevel, exam, subject, chapter])
  // Tabs view: search prunes the tree; each column falls back to its first item.
  const tabTree = useMemo(() => filterTree(fullTree, text.trim().toLowerCase()), [fullTree, text])
  const pickIn = (list, id) => list.find((n) => n._id === id) || list[0] || null
  const tExam = pickIn(tabTree, exam)
  const tSubject = tExam ? pickIn(tExam.children, subject) : null
  const tChapter = tSubject ? pickIn(tSubject.children, chapter) : null

  const names = useMemo(() => new Map([...exams, ...subjects, ...chapters].map((n) => [n._id, n.name])), [exams, subjects, chapters])
  const q = text.trim().toLowerCase()
  const matched = q ? topics.filter((t) => t.name.toLowerCase().includes(q)) : topics
  const pages = Math.max(1, Math.ceil(matched.length / pageSize))
  const cur = Math.min(page, pages)
  const rows = matched.slice((cur - 1) * pageSize, cur * pageSize).map((t) => ({ ...t, id: t._id }))

  const subjectRows = subjects.filter((s) => s.parentId === exam)
  const chapterRows = chapters.filter((c) => c.parentId === subject)
  const filtered = !!(exam || subject || chapter || q)
  const saved = (text, tone = 'success') => {
    setModal(null)
    setNotice({ tone, text })
    treeRes.reload()
  }
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1) }

  return (
    <>
      <PageHeader
        preview={false}
        title="Topics"
        subtitle="Topics from your syllabus (exam → subject → chapter → topic). Tag questions with them to filter the question bank."
        actions={<Button icon={Plus} onClick={() => setModal({ add: true })}>Add topics</Button>}
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      {view === 'List' && <LoadError res={treeRes} what="topics" />}

      <Toolbar>
        <SearchInput placeholder="Search topics" value={text} onChange={reset(setText)} />
        {view === 'List' && (<>
        <Select value={exam} onChange={reset((v) => { setExam(v); setSubject(''); setChapter('') })} options={opts(exams, 'All exams')} className="sm:w-48" aria-label="Exam" />
        <Select value={subject} disabled={!exam} onChange={reset((v) => { setSubject(v); setChapter('') })} options={opts(subjectRows, 'All subjects')} className="sm:w-44" aria-label="Subject" />
        <Select value={chapter} disabled={!subject} onChange={reset(setChapter)} options={opts(chapterRows, 'All chapters')} className="sm:w-52" aria-label="Chapter" />
        </>)}
        {filtered && <Button variant="ghost" onClick={() => { setExam(''); setSubject(''); setChapter(''); setText(''); setPage(1) }}>Reset</Button>}
        <div className="flex items-center gap-2 sm:ml-auto">
        {view === 'List' && (
        <label className="flex items-center gap-2 text-sm font-medium text-ink-2">
          Show
          <Select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }} options={PAGE_SIZES.map((n) => ({ value: n, label: `${n} per page` }))} className="w-36" aria-label="Topics per page" />
        </label>
        )}
          <Segmented options={['Tabs', 'List']} value={view} onChange={setView} />
        </div>
      </Toolbar>

      {view === 'Tabs' ? (
        <Card padded={false}>
          <LoadError res={treeRes} what="the syllabus" className="m-3" />
          {!treeRes.stale ? (
            <div className="py-16 text-center text-sm text-ink-2">Loading…</div>
          ) : tabTree.length === 0 && q ? (
            <div className="p-5"><EmptyState icon={FolderTree} title="No matches" text="Try another search." /></div>
          ) : (
            <div className="grid divide-y divide-line lg:grid-cols-[210px_210px_230px_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
              <VTabs
                title="Exams" level="exam" items={tabTree} value={tExam?._id}
                onChange={(id) => { setExam(id); setSubject(''); setChapter('') }}
                onAdd={() => setModal({ addNode: { level: 'exam', parent: null } })}
                onEdit={(n) => setModal({ rename: n })} onDelete={(n) => setModal({ del: n })}
              />
              <VTabs
                title="Subjects" level="subject" items={tExam?.children || []} value={tSubject?._id} parentMissing={!tExam}
                onChange={(id) => { setSubject(id); setChapter('') }}
                onAdd={() => setModal({ addNode: { level: 'subject', parent: tExam } })}
                onEdit={(n) => setModal({ rename: n })} onDelete={(n) => setModal({ del: n })}
              />
              <VTabs
                title="Chapters" level="chapter" items={tSubject?.children || []} value={tChapter?._id} parentMissing={!tSubject}
                onChange={setChapter}
                onAdd={() => setModal({ addNode: { level: 'chapter', parent: tSubject } })}
                onEdit={(n) => setModal({ rename: n })} onDelete={(n) => setModal({ del: n })}
              />
              {/* content: topics of the selected chapter */}
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{tChapter ? tChapter.name : 'Topics'}</div>
                    {tChapter && <div className="truncate text-xs text-ink-2">{tExam.name} › {tSubject.name} · {plural(tChapter.children.length, 'topic')}</div>}
                  </div>
                  {tChapter && <Button size="sm" icon={Plus} onClick={() => setModal({ add: true, preset: { exam: tExam._id, subject: tSubject._id, chapter: tChapter._id } })}>Add topics</Button>}
                </div>
                <div className="max-h-[68vh] overflow-y-auto p-3">
                  {!tChapter ? (
                    <p className="py-10 text-center text-sm text-ink-2">Choose a chapter to see its topics.</p>
                  ) : tChapter.children.length === 0 ? (
                    <p className="py-10 text-center text-sm text-ink-2">No topics in this chapter yet.</p>
                  ) : (
                    <ol className="grid gap-1.5">
                      {tChapter.children.map((t, i) => (
                        <li key={t._id} className="group flex items-center gap-3 rounded-lg border border-line px-3 py-2 hover:bg-page/60">
                          <span className="w-6 shrink-0 text-right text-xs tabular-nums text-ink-2">{i + 1}.</span>
                          <span className="min-w-0 flex-1 text-sm">{t.name}</span>
                          {count(t) > 0 && <span className="text-xs text-ink-2">{count(t)}</span>}
                          <span className="flex shrink-0 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                            <IconButton icon={Pencil} label="Rename" tone="brand" onClick={() => setModal({ rename: t })} />
                            <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: t })} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      ) : (

      <Table
        rows={rows}
        loading={!treeRes.stale}
        empty={filtered ? 'No topics match these filters.' : 'No topics yet. Add some, or use Add topics.'}
        pagination={{ page: cur, pageSize, total: matched.length, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Topic', render: (t) => <span className="flex items-center gap-2 font-semibold"><Hash className="size-4 shrink-0 text-brand" />{t.name}</span> },
          { key: 'chapter', label: 'Chapter', render: (t) => names.get(t.ancestors[2]) || '—' },
          { key: 'subject', label: 'Subject', render: (t) => names.get(t.ancestors[1]) || '—' },
          { key: 'exam', label: 'Exam', render: (t) => <span className="text-ink-2">{names.get(t.ancestors[0]) || '—'}</span> },
          {
            key: 'a',
            label: '',
            align: 'right',
            render: (t) => (
              <div className="flex justify-end">
                <IconButton icon={Pencil} label="Rename" tone="brand" onClick={() => setModal({ rename: t })} />
                <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: t })} />
              </div>
            ),
          },
        ]}
      />
      )}

      {modal?.add && <AddTopicsModal exams={exams} subjects={subjects} chapters={chapters} preset={modal.preset || { exam, subject, chapter }} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.addNode && <AddNodeModal level={modal.addNode.level} parent={modal.addNode.parent} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.rename && <RenameModal topic={modal.rename} onClose={() => setModal(null)} onSaved={saved} />}
      {modal?.del && (
        <ConfirmModal
          title={`Delete ${modal.del.level || 'topic'}?`}
          message={`"${modal.del.name}" will be removed from the syllabus. Anything with items under it, or that questions are tagged with, can't be deleted until those are moved or untagged.`}
          onConfirm={async () => {
            await request(`${TREE}${modal.del._id}`, { method: 'DELETE' })
            saved(`Deleted "${modal.del.name}".`)
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}
