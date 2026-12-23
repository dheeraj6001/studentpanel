// Tests: list + detail. Backend: backend/app/controllers/admin/testsController.py (/api/admin/tests)
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Clock, Copy, GripVertical, FileStack, Shuffle, FileText, FileUp, FolderUp, Link2, Pencil, Plus, Printer, Share2, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { request, SITE_URL } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FormModal, LoadError, PageNotice } from '../components/dialogs'
import { Html } from '../components/RichText'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  InfoList,
  Input,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  Person,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatGrid,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  Toolbar,
} from '../components/ui'
import { createdAt, fmtDateTime, idOf, localDateTime, plainText, plural, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'
import { cap, DIFFICULTIES, Q_TYPES, subjectRows, TYPE_TONE, typeOf } from '../lib/questions'

export { AiGeneratorPage, ImportQuestionsPage, PassageDetailPage, PassagesPage, QuestionEditorPage, QuestionsPage } from './questions'
export { ImportTestPage } from './importTest'
export { ReportDetailPage, ReportsPage } from './reports'

const API = '/api/admin/tests/'
const PAGE_SIZES = [10, 20, 50, 100]
const TREE = '/api/admin/topic-tree/'
const KINDS = [{ value: '', label: 'All types' }, { value: 'full_mock', label: 'Full mock tests' }, { value: 'subject', label: 'Subject tests' }, { value: 'previous_year', label: 'Previous year papers' }]
const VIEW_KEY = 'tests_view'
const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'Cards' ? 'Cards' : 'List'
  } catch {
    return 'List'
  }
}
const testStatus = (t) => (t?.status === 'published' ? 'Published' : 'Draft')

/* ================= Create / edit test ================= */

/** A starting name for a test created from the filters: "NEET (UG) — Biology Subject Test". */
const KIND_NAME = { full_mock: 'Full Mock Test', subject: 'Subject Test', previous_year: 'Previous Year Paper' }
function suggestName(preset) {
  if (!preset?.exam) return ''
  const what = preset.kind === 'subject' && preset.subject ? `${preset.subject.name} Subject Test` : KIND_NAME[preset.kind] || ''
  return `${preset.exam.name}${what ? ` — ${what}` : ''}`
}

/** test: a test detail (snake_case fields) to edit, or null for a new one. */
function TestFormModal({ test, testId, preset, onClose, onSaved }) {
  const now = new Date()
  // Where the new test sits in the syllabus tree (Tests -> Topics); preset = the filters it was opened from.
  const [syl, setSyl] = useState({ examId: preset?.exam?._id || '', subjectId: preset?.subject?._id || '', testKind: preset?.kind || '' })
  const exams = useApi(test ? null : TREE, { level: 'exam' }).stale
  const subjects = useApi(!test && syl.examId ? TREE : null, { parentId: syl.examId }).stale
  const [f, setF] = useState(() => ({
    testName: test?.test_name ?? suggestName(preset),
    description: test?.description ?? '',
    status: test?.status === 'published' ? 'published' : 'draft',
    totalDurationMinutes: test?.time_limit ?? 60,
    questionAttemptTimeSeconds: test?.question_attempt_time_seconds || 60,
    passingPercentage: test?.passing_percentage ?? 40,
    startDate: localDateTime(test?.start_date) || localDateTime(now),
    endDate: localDateTime(test?.end_date) || localDateTime(new Date(now.getTime() + 7 * 86400000)),
    isNegativeMarking: !!test?.is_negative_marking,
    isPublic: !!test?.is_public,
    instructionId: test?.instruction_id || '',
  }))
  // Instructions shown to students before the test starts (Library → Categories → Instructions).
  const instructions = useApi(test ? '/api/admin/misc/instructions/' : null).stale
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  async function submit() {
    if (!f.testName.trim()) throw new Error('Enter a test name.')
    if (f.endDate <= f.startDate) throw new Error('The closing time must be after the opening time.')
    const { instructionId, ...rest } = f
    const body = {
      ...rest,
      testName: f.testName.trim(),
      totalDurationMinutes: Number(f.totalDurationMinutes) || 0,
      questionAttemptTimeSeconds: Number(f.questionAttemptTimeSeconds) || 0,
      passingPercentage: Number(f.passingPercentage) || 0,
    }
    if (test) {
      await request(`${API}${testId}`, { method: 'PUT', body: { ...body, instructionId: instructionId || '' } })
      onSaved(testId)
    } else {
      const res = await request(`${API}create-test`, { method: 'POST', body: { ...body, ...syl, examId: syl.examId || null, subjectId: syl.subjectId || null, testKind: syl.testKind || null, totalSubjects: 0, totalQuestions: 0, subjects: [] } })
      onSaved(idOf(res?.results?._id))
    }
  }

  return (
    <FormModal title={test ? 'Test settings' : 'Create test'} size="lg" submitLabel={test ? 'Save' : 'Create test'} onSubmit={submit} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Test name" required className="sm:col-span-2"><Input value={f.testName} onChange={set('testName')} placeholder="e.g. Physics — Mock Test 1" autoFocus /></Field>
        {!test && (
          <>
            <Field label="Exam" hint="From Tests → Topics.">
              <Select value={syl.examId} onChange={(e) => setSyl({ ...syl, examId: e.target.value, subjectId: '' })} options={[{ value: '', label: 'No exam' }, ...(exams || []).map((x) => ({ value: x._id, label: x.name }))]} />
            </Field>
            <Field label="Subject">
              <Select value={syl.subjectId} disabled={!syl.examId} onChange={(e) => setSyl({ ...syl, subjectId: e.target.value, testKind: e.target.value ? 'subject' : syl.testKind })} options={[{ value: '', label: syl.examId ? 'All subjects' : 'Choose an exam first' }, ...(subjects || []).map((x) => ({ value: x._id, label: x.name }))]} />
            </Field>
            <Field label="Type" className="sm:col-span-2">
              <Select value={syl.testKind} onChange={(e) => setSyl({ ...syl, testKind: e.target.value })} options={[{ value: '', label: 'Not set' }, ...KINDS.slice(1)]} />
            </Field>
          </>
        )}
        <Field label="Status">
          <Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft — hidden from students' }, { value: 'published', label: 'Published' }]} />
        </Field>
        <Field label="Duration (minutes)"><Input type="number" min="1" value={f.totalDurationMinutes} onChange={set('totalDurationMinutes')} /></Field>
        <Field label="Opens"><Input type="datetime-local" value={f.startDate} onChange={set('startDate')} /></Field>
        <Field label="Closes"><Input type="datetime-local" value={f.endDate} onChange={set('endDate')} /></Field>
        <Field label="Time per question (seconds)"><Input type="number" min="1" value={f.questionAttemptTimeSeconds} onChange={set('questionAttemptTimeSeconds')} /></Field>
        <Field label="Pass mark (%)"><Input type="number" min="0" max="100" value={f.passingPercentage} onChange={set('passingPercentage')} /></Field>
        <Field label="Description (optional)" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set('description')} /></Field>
        {test && (
          <Field label="Instructions shown before the test" className="sm:col-span-2" hint="Write instruction sets under Library → Categories & subjects → Instructions.">
            <Select value={f.instructionId} onChange={set('instructionId')} options={[{ value: '', label: 'None' }, ...(Array.isArray(instructions) ? instructions : []).map((x) => ({ value: idOf(x._id ?? x.id), label: x.title || 'Untitled' }))]} />
          </Field>
        )}
        <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4 accent-brand" checked={f.isNegativeMarking} onChange={set('isNegativeMarking')} />
          Negative marking — deduct marks for wrong answers
        </label>
        <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4 accent-brand" checked={f.isPublic} onChange={set('isPublic')} />
          Public mock test — anyone with the link can take it, no account needed
        </label>
      </div>
    </FormModal>
  )
}

/** A test filled with random approved questions from chosen subjects (POST /tests/create-random-test). */
function RandomTestModal({ onClose, onSaved }) {
  const subjects = subjectRows(useApi('/api/admin/tests/getsubjects').stale)
  const [name, setName] = useState('')
  const [rows, setRows] = useState([{ subjectName: '', questionCount: 10 }])
  const setRow = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <FormModal
      title="Random test from question bank"
      submitLabel="Create test"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) throw new Error('Enter a test name.')
        const list = rows.filter((r) => r.subjectName && Number(r.questionCount) > 0).map((r) => ({ subjectName: r.subjectName, questionCount: Number(r.questionCount) }))
        if (!list.length) throw new Error('Choose at least one subject and how many questions to pick from it.')
        const res = await request(`${API}create-random-test`, { method: 'POST', body: { testName: name.trim(), subjects: list } })
        onSaved(idOf(res?.results?._id))
      }}
    >
      <Field label="Test name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mixed practice test" autoFocus /></Field>
      <Field label="Questions to pick" hint="Approved questions are drawn at random from each subject. You can change the test's settings afterwards.">
        <div className="grid gap-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_100px_32px] gap-2">
              <Select value={r.subjectName} onChange={(e) => setRow(i, 'subjectName', e.target.value)} options={[{ value: '', label: 'Choose a subject…' }, ...subjects.map((x) => ({ value: x.title, label: x.title }))]} />
              <Input type="number" min="1" value={r.questionCount} onChange={(e) => setRow(i, 'questionCount', e.target.value)} aria-label="Number of questions" />
              <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : x))} />
            </div>
          ))}
          <Button size="sm" variant="soft" icon={Plus} className="justify-self-start" onClick={() => setRows((x) => [...x, { subjectName: '', questionCount: 10 }])}>Add subject</Button>
        </div>
      </Field>
    </FormModal>
  )
}

function ShareModal({ test, onClose }) {
  const [copied, setCopied] = useState('')
  const [days, setDays] = useState('7')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [tokenUrl, setTokenUrl] = useState('')
  const links = [['Students (after login)', `${SITE_URL}/student/tests/${test.id}`], ...(test.is_public ? [['Public mock test link', `${SITE_URL}/mock-test/${test.id}`]] : []), ...(tokenUrl ? [['Public link (JWT token, no login)', tokenUrl]] : [])]
  const makeToken = async () => {
    setBusy(true); setErr('')
    try {
      const res = await request(`${API}${test.id}/share-token`, { method: 'POST', body: { days: Number(days) } })
      setTokenUrl(`${SITE_URL}/mock-test/${test.id}?t=${res.results.token}`)
    } catch (e) { setErr(e.message || 'Could not create the link') } finally { setBusy(false) }
  }
  const copy = (url) => navigator.clipboard?.writeText(url).then(() => setCopied(url), () => {})
  return (
    <Modal open onClose={onClose} title="Share test" size="sm">
      <div className="grid gap-4">
        <div className="font-semibold">{test.test_name || 'Untitled test'}</div>
        {links.map(([label, url]) => (
          <Field key={url} label={label}>
            <div className="flex gap-2">
              <Input readOnly value={url} onFocus={(e) => e.target.select()} />
              <Button variant="secondary" icon={Copy} onClick={() => copy(url)}>{copied === url ? 'Copied' : 'Copy'}</Button>
            </div>
          </Field>
        ))}
        <Field label="Public link with token" hint="Anyone with the link can take the test without logging in, until it expires. Works even if the test isn't public.">
          <div className="flex gap-2">
            <Select value={days} onChange={(e) => setDays(e.target.value)} options={[{ value: '1', label: '1 day' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
            <Button icon={Link2} onClick={makeToken} disabled={busy}>{tokenUrl ? 'Regenerate' : 'Create link'}</Button>
          </div>
        </Field>
        {err && <Notice tone="danger">{err}</Notice>}
        <Button variant="secondary" icon={Share2} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Take the test "${test.test_name}" here: ${links[links.length - 1][1]}`)}`, '_blank', 'noopener')}>
          Share on WhatsApp
        </Button>
        {test.status !== 'published' && <Notice tone="info">This test is a draft. Publish it so students can take it.</Notice>}
      </div>
    </Modal>
  )
}

/* ================= Tests list ================= */
export function TestsPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [view, setViewState] = useState(readView)
  const setView = (v) => {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* storage blocked: the choice just won't be remembered */
    }
  }
  const [pageSize, setPageSize] = useState(10)
  // Syllabus filters: exam -> subject come from the `topics` tree (Tests -> Topics); kind is the test type.
  // Kept in the URL (/tests?exam=…&subject=…&kind=…) so a filtered list can be bookmarked or shared.
  const [params] = useSearchParams()
  const exam = params.get('exam') || ''
  const subject = params.get('subject') || ''
  const kind = params.get('kind') || ''
  const exams = useApi(`${TREE}`, { level: 'exam' })
  const subjects = useApi(exam ? TREE : '', { parentId: exam })
  const openCreate = () => setModal({
    kind: 'create',
    preset: {
      exam: (exams.stale || []).find((x) => x._id === exam),
      subject: (subjects.stale || []).find((x) => x._id === subject),
      kind: kind || (subject ? 'subject' : ''),
    },
  })
  const [page, setPage] = usePage(`${tab}|${search}|${view}|${exam}|${subject}|${kind}|${pageSize}`)
  const [modal, setModal] = useState(null) // {kind: 'create'|'share'|'delete', test}
  const [notice, setNotice] = useState(null)

  const res = useApi(API, { page, size: pageSize, search, status: tab === 'all' ? '' : tab, with_stats: true, exam_id: exam, subject_id: subject, kind })
  const shown = res.data ?? res.stale
  const tests = withIds(shown?.data)
  const stats = shown?.stats

  return (
    <>
      <PageHeader preview={false} title="Tests" subtitle="Create online tests and share them with students." actions={<><Button variant="secondary" icon={FolderUp} onClick={() => navigate('/admin/tests/import')}>Import test</Button><Button variant="secondary" icon={Shuffle} onClick={() => setModal({ kind: 'random' })}>Random test</Button><Button icon={Plus} onClick={openCreate}>Create test</Button></>} />
      <Tabs
        tabs={[{ id: 'all', label: 'All', count: stats?.all }, { id: 'published', label: 'Published', count: stats?.published }, { id: 'draft', label: 'Drafts', count: stats?.draft }]}
        value={tab}
        onChange={setTab}
        className="mb-4"
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="tests" />
      <Toolbar>
        <SearchInput placeholder="Search tests by name" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex items-center gap-2 sm:ml-auto">
          <label className="flex items-center gap-2 text-sm font-medium text-ink-2">
            Show
            <Select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              options={PAGE_SIZES.map((n) => ({ value: n, label: `${n} per page` }))}
              className="w-36"
              aria-label="Tests per page"
            />
          </label>
          <Segmented options={['List', 'Cards']} value={view} onChange={setView} />
        </div>
      </Toolbar>

      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading tests…</div></Card>
      ) : tests.length === 0 ? (
        <EmptyState icon={FileText} title={search || exam || kind ? 'No tests match your filters' : 'No tests yet'} text={search || exam || kind ? 'Try other filters or another name.' : 'Create a test, then add subjects and questions to it.'} action={!search && <Button icon={Plus} onClick={openCreate}>{exam || kind ? 'Create a test for these filters' : 'Create test'}</Button>} />
      ) : (
        <div className={res.loading ? 'opacity-60' : ''}>
          {view === 'List' ? (
            <Table
              rows={tests}
              columns={[
                {
                  key: 'test_name',
                  label: 'Test',
                  render: (t) => (
                    <div>
                      <Link to={`/admin/tests/${t.id}`} className="font-semibold hover:text-brand">{t.test_name || 'Untitled test'}</Link>
                      {t.exam_name && <div className="mt-0.5 text-xs font-normal text-ink-2">{t.exam_name}</div>}
                    </div>
                  ),
                },
                { key: 'total_qs', label: 'Questions', render: (t) => t.total_qs ?? 0 },
                { key: 'time_limit', label: 'Duration', render: (t) => (t.time_limit ? `${t.time_limit}m` : '—') },
                { key: 'attempts', label: 'Attempts', render: (t) => t.attempts?.total ?? 0 },
                { key: 'status', label: 'Status', render: (t) => <span className="inline-flex gap-1.5">{t.is_public && <Badge tone="purple">Public</Badge>}<StatusBadge status={testStatus(t)} /></span> },
                { key: 'created', label: 'Created', render: (t) => createdAt(t.id)?.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) ?? '—' },
                {
                  key: 'action',
                  label: 'Action',
                  render: (t) => (
                    <span className="flex justify-end">
                      <IconButton icon={Share2} label="Share" tone="brand" onClick={() => setModal({ kind: 'share', test: t })} />
                      <IconButton icon={Pencil} label="Open" tone="brand" onClick={() => navigate(`/admin/tests/${t.id}`)} />
                      <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ kind: 'delete', test: t })} />
                    </span>
                  ),
                },
              ]}
              loading={res.loading}
              footer={false}
            />
          ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {tests.map((t) => (
              <Card key={t.id} className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><FileText className="size-5" /></div>
                  <div className="flex gap-1.5">{t.is_public && <Badge tone="purple">Public</Badge>}<StatusBadge status={testStatus(t)} /></div>
                </div>
                <Link to={`/admin/tests/${t.id}`} className="font-bold hover:text-brand">{t.test_name || 'Untitled test'}</Link>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  {[['Questions', t.total_qs ?? 0], ['Duration', t.time_limit ? `${t.time_limit}m` : '—'], ['Attempts', t.attempts?.total ?? 0]].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-page py-2"><div className="text-sm font-bold">{v}</div><div className="text-ink-2">{k}</div></div>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                  <span className="text-xs text-ink-2">Created {createdAt(t.id)?.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) ?? '—'}</span>
                  <div className="flex">
                    <IconButton icon={Share2} label="Share" tone="brand" onClick={() => setModal({ kind: 'share', test: t })} />
                    <IconButton icon={Pencil} label="Open" tone="brand" onClick={() => navigate(`/admin/tests/${t.id}`)} />
                    <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ kind: 'delete', test: t })} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
          )}
          {(shown?.total ?? 0) > pageSize && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={pageSize} total={shown.total} onPage={setPage} /></div>
          )}
        </div>
      )}


      {modal?.kind === 'create' && <TestFormModal preset={modal.preset} onClose={() => setModal(null)} onSaved={(id) => navigate(`/admin/tests/${id}`)} />}
      {modal?.kind === 'random' && <RandomTestModal onClose={() => setModal(null)} onSaved={(id) => navigate(`/admin/tests/${id}`)} />}
      {modal?.kind === 'share' && <ShareModal test={modal.test} onClose={() => setModal(null)} />}
      {modal?.kind === 'delete' && (
        <ConfirmModal
          title="Delete test?"
          message={`"${modal.test.test_name || 'Untitled test'}" will be deleted. Its questions stay in your question bank.`}
          onConfirm={async () => {
            await request(`${API}${modal.test.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Test deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Test detail ================= */

function AddSubjectModal({ testId, taken, onClose, onSaved }) {
  const subjects = useApi('/api/admin/tests/getsubjects')
  const options = subjectRows(subjects.stale).filter((s) => !taken.includes(s.id))
  const [f, setF] = useState({ subject_id: '', no_of_question: 10, subject_time: 0, qlimit: 0 })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createErr, setCreateErr] = useState('')
  async function createSubject() {
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setCreateErr('')
    try {
      const r = await request('/api/admin/misc/subjects/', { method: 'POST', body: { name } })
      const id = idOf(r?.data?._id ?? r?.data?.id)
      subjects.reload()
      setF((p) => ({ ...p, subject_id: id }))
      setNewName('')
    } catch (err) {
      setCreateErr(err.message)
    } finally {
      setCreating(false)
    }
  }
  return (
    <FormModal
      title="Add a subject"
      submitLabel="Add subject"
      onClose={onClose}
      onSubmit={async () => {
        if (!f.subject_id) throw new Error('Choose a subject.')
        await request(`${API}addSubject/${testId}`, { method: 'POST', body: { subject: f } })
        onSaved()
      }}
    >
      <Field label="Subject" required hint={subjects.stale && !options.length ? 'Every subject is already on this test. Add more under Library → Categories & subjects.' : undefined}>
        <Select value={f.subject_id} onChange={set('subject_id')} options={[{ value: '', label: subjects.stale ? 'Choose a subject…' : 'Loading…' }, ...options.map((s) => ({ value: s.id, label: s.title }))]} />
      </Field>
      <Field label="Subject not in the list? Create it" hint={createErr || undefined}>
        <div className="flex gap-2">
          <Input value={newName} placeholder="New subject name…" onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createSubject() } }} />
          <Button type="button" variant="soft" icon={Plus} disabled={creating || !newName.trim()} onClick={createSubject}>Create</Button>
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Planned questions"><Input type="number" min="0" value={f.no_of_question} onChange={set('no_of_question')} /></Field>
        <Field label="Time (minutes)" hint="0 = no separate limit"><Input type="number" min="0" value={f.subject_time} onChange={set('subject_time')} /></Field>
        <Field label="Attempt limit" hint="0 = all"><Input type="number" min="0" value={f.qlimit} onChange={set('qlimit')} /></Field>
      </div>
    </FormModal>
  )
}

/** Pick questions from the bank (or the shared QBank) and attach them under one of the test's subjects. */
function AttachQuestionsModal({ testId, subjects, attachedIds, onClose, onAttached }) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.subject_id || '')
  const [source, setSource] = useState('mine')
  const [scope, setScope] = useState('subject') // subject = only the target subject's questions, all = every subject
  const [text, setText] = useState('')
  const [qType, setQType] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [topicId, setTopicId] = useState('')
  const topicsRaw = useApi('/api/admin/misc/topics/').stale
  const topics = (Array.isArray(topicsRaw) ? topicsRaw : []).map((t) => ({ id: idOf(t._id ?? t.id), title: t.topic || 'Untitled' }))
  const search = useDebounced(text.trim())
  const filterSubject = scope === 'subject' ? subjectId : ''
  const key = `${source}|${search}|${qType}|${difficulty}|${filterSubject}|${topicId}`
  const [page, setPage] = usePage(key)
  const [selected, setSelected] = useSelection(`${source}|${filterSubject}`)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const res = useApi(subjectId ? `${API}searchquestions` : null, { source, search, q_type: qType, difficulty, subject_id: filterSubject, topic_id: topicId, page, size: 10 })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results).map((r) => ({ ...r, attached: attachedIds.has(r.id) }))

  async function attach() {
    setBusy(true)
    setError('')
    try {
      await request(`${API}attachquestion/${testId}`, { method: 'POST', body: { subject_id: subjectId, question_ids: selected } })
      onAttached(selected.length)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title="Attach questions"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={attach} disabled={busy || !selected.length}>{busy ? 'Attaching…' : `Attach ${selected.length || ''} selected`}</Button>
        </>
      }
    >
      {!subjects.length ? (
        <Notice tone="info">Add a subject to this test first. Questions are attached under a subject.</Notice>
      ) : (
        <>
          <div className="mb-3 grid gap-3 sm:grid-cols-3">
            <Field label="Attach to subject"><Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} options={subjects.map((s) => ({ value: s.subject_id, label: s.subject_name || 'Untitled subject' }))} /></Field>
            <Field label="Questions from"><Select value={source} onChange={(e) => setSource(e.target.value)} options={[{ value: 'mine', label: 'My question bank' }, { value: 'shared', label: 'QBank (shared)' }]} /></Field>
            <Field label="Show questions of"><Select value={scope} onChange={(e) => setScope(e.target.value)} options={[{ value: 'subject', label: 'Only this subject' }, { value: 'all', label: 'All subjects' }]} /></Field>
          </div>
          <Toolbar>
            <SearchInput placeholder="Search question text" value={text} onChange={(e) => setText(e.target.value)} />
            <Select className="sm:w-40" value={qType} onChange={(e) => setQType(e.target.value)} options={[{ value: '', label: 'All types' }, ...Q_TYPES.map((t) => ({ value: t.value, label: t.label }))]} />
            <Select className="sm:w-36" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} options={[{ value: '', label: 'Any difficulty' }, ...DIFFICULTIES.map((d) => ({ value: d, label: cap(d) }))]} />
            {topics.length > 0 && <Select className="sm:w-36" value={topicId} onChange={(e) => setTopicId(e.target.value)} options={[{ value: '', label: 'All topics' }, ...topics.map((t) => ({ value: t.id, label: t.title }))]} />}
          </Toolbar>
          {error && <Notice tone="error" className="mb-3">{error}</Notice>}
          <LoadError res={res} what="questions" className="mb-3" />
          <Table
            selectable
            selected={selected}
            onSelect={(ids) => setSelected(ids.filter((id) => !attachedIds.has(id)))}
            loading={res.loading}
            rows={rows}
            empty={scope === 'subject' ? 'No approved questions are tagged with this subject. Choose "All subjects" above to browse every approved question.' : 'No approved questions found.'}
            pagination={{ page, pageSize: 10, total: shown?.total ?? 0, onPage: setPage }}
            columns={[
              { key: 'question', label: 'Question', render: (r) => <div className="line-clamp-2 max-w-md">{plainText(r.question) || '—'}</div> },
              { key: 'marks', label: 'Marks', render: (r) => `+${r.marks?.positive ?? 1} / −${r.marks?.negative ?? 0}` },
              { key: 'st', label: 'Status', render: (r) => (r.attached ? <Badge tone="green">On test</Badge> : r.unassigned ? <Badge tone="amber">No subject</Badge> : null) },
            ]}
          />
        </>
      )}
    </Modal>
  )
}

/** Assign the test directly to students (students list with has_test, POST/DELETE /students/{id}/tests). */
function AssignStudentsModal({ testId, onClose }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const res = useApi('/api/admin/students/', { page, limit: 10, search, assigned_test: testId })
  const shown = res.data ?? res.stale

  async function toggle(s) {
    setBusyId(s.id)
    setError('')
    try {
      if (s.has_test) await request(`/api/admin/students/${s.id}/tests/${testId}`, { method: 'DELETE' })
      else await request(`/api/admin/students/${s.id}/tests`, { method: 'POST', body: { test_id: testId } })
      res.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Modal open onClose={onClose} title="Assign to students" size="lg">
      <p className="mb-3 text-sm text-ink-2">Students assigned here can take this test even if it isn't in one of their packages.</p>
      <Toolbar><SearchInput placeholder="Search students…" value={text} onChange={(e) => setText(e.target.value)} className="sm:max-w-none" /></Toolbar>
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      <LoadError res={res} what="students" className="mb-3" />
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty="No students found."
        pagination={{ page, pageSize: 10, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email} sub={r.email} /> },
          {
            key: 'a',
            label: 'Action',
            align: 'right',
            render: (r) => (
              <Button size="sm" variant={r.has_test ? 'secondary' : 'primary'} disabled={!!busyId} onClick={() => toggle(r)}>
                {busyId === r.id ? '…' : r.has_test ? 'Remove' : 'Assign'}
              </Button>
            ),
          },
        ]}
      />
    </Modal>
  )
}

function QuestionRow({ q, index, onRemove, selected, onToggle, onMove, count }) {
  const t = typeOf(q)
  return (
    <li className={`flex items-start gap-3 rounded-xl border p-3 ${selected ? 'border-brand/40 bg-brand-soft/30' : 'border-line'}`}>
      <input type="checkbox" className="mt-1.5 size-4 shrink-0 accent-brand" checked={!!selected} onChange={onToggle} aria-label={`Select question ${index + 1}`} />
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-page text-xs font-bold">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <Html html={q.question} className="text-sm" />
        {q.options?.length > 0 && (
          <ol className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
            {q.options.map((o, i) => (
              <li key={i} className={q.correct?.includes(i) ? 'rounded-md bg-green-50 px-2 py-1 text-green-800' : 'rounded-md bg-page/60 px-2 py-1'}>
                <b className="float-left mr-1">{String.fromCharCode(65 + i)}.</b><Html as="span" html={o} />
              </li>
            ))}
          </ol>
        )}
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <Badge tone={TYPE_TONE[t.doc]}>{t.label}</Badge>
          <Badge>+{q.marks ?? 1} / −{q.negative ?? 0}</Badge>
          {q.shared && <Badge tone="purple">QBank</Badge>}
          {q.answer_value && <Badge tone="green">Answer: {q.answer_value}</Badge>}
        </div>
      </div>
      <div className="flex shrink-0">
        {onMove && <IconButton icon={ArrowUp} label="Move up" disabled={index === 0} onClick={() => onMove(-1)} />}
        {onMove && <IconButton icon={ArrowDown} label="Move down" disabled={index === count - 1} onClick={() => onMove(1)} />}
        {!q.shared && <Link to={`/admin/questions/${q.qid}/edit`} aria-label="Edit question" title="Edit question" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Pencil className="size-4" /></Link>}
        <IconButton icon={Trash2} label="Remove from test" tone="danger" onClick={onRemove} />
      </div>
    </li>
  )
}

/** Change the order of a test's subjects (sections): drag rows or use the arrows, then save once. */
function ReorderSubjectsModal({ testId, subjects, onClose, onSaved }) {
  const [order, setOrder] = useState(subjects)
  const [drag, setDrag] = useState(null)
  const move = (from, to) => {
    if (to < 0 || to >= order.length || from === to) return
    setOrder((o) => {
      const out = [...o]
      out.splice(to, 0, out.splice(from, 1)[0])
      return out
    })
  }
  const changed = order.some((x, i) => x.subject_id !== subjects[i].subject_id)
  return (
    <FormModal
      title="Reorder subjects"
      submitLabel="Save order"
      onClose={onClose}
      onSubmit={async () => {
        if (changed) await request(`${API}${testId}/arrange`, { method: 'PUT', body: { subject_order: order.map((x) => x.subject_id) } })
        onSaved(changed)
      }}
    >
      <p className="text-sm text-ink-2">Students see the subjects in this order. Drag a row, or use the arrows.</p>
      <ol className="grid gap-2">
        {order.map((s, i) => (
          <li
            key={s.subject_id}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { move(drag, i); setDrag(null) }}
            onDragEnd={() => setDrag(null)}
            className={`flex cursor-grab items-center gap-3 rounded-xl border bg-white p-2.5 ${drag === i ? 'border-brand opacity-60' : 'border-line'}`}
          >
            <GripVertical className="size-4 shrink-0 text-ink-2" />
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand text-xs font-bold text-white">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.subject_name || 'Untitled subject'}<span className="ml-2 text-xs font-normal text-ink-2">{plural(s.total_qs ?? 0, 'question')}</span></span>
            <IconButton icon={ArrowUp} label="Move up" type="button" disabled={i === 0} onClick={() => move(i, i - 1)} />
            <IconButton icon={ArrowDown} label="Move down" type="button" disabled={i === order.length - 1} onClick={() => move(i, i + 1)} />
          </li>
        ))}
      </ol>
    </FormModal>
  )
}

export function TestDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(`${API}getTestDetail/${id}`)
  const [modal, setModal] = useState(null) // settings | subject | attach | assign | share | delete | {removeSubject} | {removeQuestion}
  const [notice, setNotice] = useState(null)
  const [picked, setPicked] = useState([]) // [{qid, subject_id}] ticked for bulk removal
  const [saving, setSaving] = useState(false)
  const [collapsed, setCollapsed] = useState({})
  const t = res.data?.results ?? res.stale?.results

  if (!t || (res.error && !res.data)) return <DetailState res={res} back={{ to: '/admin/tests', label: 'Tests' }} what="this test" icon={FileText} />

  const subjects = t.subjects || []
  const unassigned = t.unassigned_questions || []
  const attachedIds = new Set([...subjects.flatMap((s) => (s.questions || []).map((q) => q.qid)), ...unassigned.map((q) => q.qid)])
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  const isPicked = (qid) => picked.some((p) => p.qid === qid)
  const togglePick = (qid, subjectId) => setPicked((p) => (p.some((x) => x.qid === qid) ? p.filter((x) => x.qid !== qid) : [...p, { qid, subject_id: subjectId }]))

  /** Reorder sections or the questions inside one (PUT /tests/{id}/arrange). */
  async function arrange(body) {
    setSaving(true)
    try {
      await request(`${API}${id}/arrange`, { method: 'PUT', body })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
      res.reload()
    } finally {
      setSaving(false)
    }
  }
  const swap = (list, i, d) => {
    const out = [...list]
    ;[out[i], out[i + d]] = [out[i + d], out[i]]
    return out
  }
  const moveSubject = (i, d) => arrange({ subject_order: swap(subjects.map((x) => x.subject_id), i, d) })
  const moveQuestion = (s, i, d) => arrange({ question_order: { [s.subject_id]: swap(s.questions.map((q) => q.qid), i, d) } })


  async function togglePublish() {
    try {
      await request(`${API}${id}`, { method: 'PUT', body: { status: t.status === 'published' ? 'draft' : 'published' } })
      done(t.status === 'published' ? 'Test moved back to drafts.' : 'Test published.')
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  const published = t.status === 'published'
  const sectionMinutes = subjects.reduce((n, s) => n + (Number(s.subject_time_minutes) || 0), 0)

  return (
    <>
      <PageHeader
        preview={false}
        title={t.test_name || 'Untitled test'}
        back={{ to: '/admin/tests', label: 'Tests' }}
        actions={
          <>
            <Button variant="secondary" icon={Users} onClick={() => setModal('assign')}>Assign</Button>
            <Button variant="secondary" icon={Link2} onClick={() => setModal('share')}>Share</Button>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
            <Button variant={published ? 'secondary' : 'primary'} onClick={togglePublish}>{published ? 'Move to drafts' : 'Publish test'}</Button>
          </>
        }
      >
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={testStatus(t)} />
          {t.is_public && <Badge tone="purple">Public mock test</Badge>}
          {!published && <span className="text-sm text-ink-2">Draft: students can't see it until you publish.</span>}
        </div>
      </PageHeader>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />

      <StatGrid>
        <StatCard icon={FileText} tone="blue" label="Questions" value={t.total_qs ?? 0} />
        <StatCard icon={FileStack} tone="purple" label="Sections" value={subjects.length} />
        <StatCard icon={Shuffle} tone="green" label="Total marks" value={t.max_score ?? 0} sub={t.passing_percentage != null ? `Pass at ${t.passing_percentage}%` : undefined} />
        <StatCard icon={Clock} tone="amber" label="Duration" value={t.time_limit ? `${t.time_limit} min` : sectionMinutes ? `${sectionMinutes} min` : 'No limit'} />
      </StatGrid>

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_300px]">
        <div className="grid min-w-0 content-start gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight">Sections &amp; questions</h2>
            <div className="flex flex-wrap gap-2">
              {subjects.length > 1 && <Button size="sm" variant="secondary" icon={ArrowUpDown} onClick={() => setModal('reorder')}>Reorder subjects</Button>}
              <Button size="sm" variant="secondary" icon={FileUp} to="/admin/questions/import">Import</Button>
              <Button size="sm" icon={Plus} onClick={() => setModal('attach')}>Attach questions</Button>
            </div>
          </div>

          {picked.length > 0 && (
            <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-white px-3 py-2 text-sm shadow-md">
              <b className="text-brand">{picked.length} selected</b>
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => setModal({ removeMany: picked })}>Remove from test</Button>
              <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear</Button>
            </div>
          )}

          {subjects.length === 0 && unassigned.length === 0 && (
            <EmptyState icon={FileStack} title="No sections yet" text="Add a subject (section) to this test, then attach questions to it." action={<Button icon={Plus} onClick={() => setModal('subject')}>Add a subject</Button>} />
          )}

          {subjects.map((s, si) => {
            const planned = Number(s.planned_questions) || 0
            const count = s.total_qs ?? (s.questions || []).length
            const pct = planned ? Math.min(100, Math.round((count / planned) * 100)) : count ? 100 : 0
            const open = !collapsed[s.subject_id]
            return (
              <section key={s.subject_id} className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-sm shadow-ink/5">
                <header className="flex flex-wrap items-center gap-3 border-b border-line bg-page/50 px-4 py-3">
                  <button type="button" onClick={() => setCollapsed((c) => ({ ...c, [s.subject_id]: open }))} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-white">{si + 1}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate font-bold">{s.subject_name || 'Untitled subject'}<ChevronDown className={`size-4 shrink-0 text-ink-2 transition-transform ${open ? '' : '-rotate-90'}`} /></span>
                      <span className="mt-1 flex items-center gap-2 text-xs text-ink-2">
                        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></span>
                        {count}{planned ? ` / ${planned}` : ''} questions{s.subject_time_minutes ? ` · ${s.subject_time_minutes} min` : ''}
                      </span>
                    </span>
                  </button>
                  <div className="flex items-center">
                    {subjects.length > 1 && <IconButton icon={ArrowUp} label="Move section up" disabled={saving || si === 0} onClick={() => moveSubject(si, -1)} />}
                    {subjects.length > 1 && <IconButton icon={ArrowDown} label="Move section down" disabled={saving || si === subjects.length - 1} onClick={() => moveSubject(si, 1)} />}
                    <IconButton icon={Plus} label="Write a new question in this section" tone="brand" onClick={() => navigate(`/admin/questions/new?test=${id}&subject=${s.subject_id}`)} />
                    <IconButton icon={Trash2} label="Remove subject" tone="danger" onClick={() => setModal({ removeSubject: s })} />
                  </div>
                </header>
                {open && (
                  <div className="p-4">
                    {(s.questions || []).length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line p-4 text-sm text-ink-2">
                        No questions in this section yet.
                        <Button size="sm" variant="soft" icon={Plus} onClick={() => setModal('attach')}>Attach questions</Button>
                      </div>
                    ) : (
                      <ol className="grid gap-2">
                        {s.questions.map((q, i) => (
                          <QuestionRow key={q.qid} q={q} index={i} count={s.questions.length} selected={isPicked(q.qid)} onToggle={() => togglePick(q.qid, s.subject_id)} onMove={saving ? undefined : (d) => moveQuestion(s, i, d)} onRemove={() => setModal({ removeQuestion: q, subjectId: s.subject_id })} />
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </section>
            )
          })}

          {unassigned.length > 0 && (
            <Card title="Questions without a subject">
              <ol className="grid gap-2">{unassigned.map((q, i) => <QuestionRow key={q.qid} q={q} index={i} selected={isPicked(q.qid)} onToggle={() => togglePick(q.qid, null)} onRemove={() => setModal({ removeQuestion: q, subjectId: null })} />)}</ol>
            </Card>
          )}

          {(subjects.length > 0 || unassigned.length > 0) && (
            <button type="button" onClick={() => setModal('subject')} className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-4 text-sm font-semibold text-ink-2 transition hover:border-brand hover:bg-brand-soft/40 hover:text-brand">
              <Plus className="size-4" /> Add a subject
            </button>
          )}
        </div>

        <aside className="grid content-start gap-4 xl:sticky xl:top-4">
          <Card title="Settings" actions={<Button size="sm" variant="secondary" icon={Pencil} onClick={() => setModal('settings')}>Edit</Button>}>
            <InfoList
              items={[
                ['Pass mark', t.passing_percentage != null ? `${t.passing_percentage}%` : '—'],
                ['Negative marking', t.is_negative_marking ? 'On' : 'Off'],
                ['Time per question', t.question_attempt_time_seconds ? `${t.question_attempt_time_seconds}s` : '—'],
                ['Opens', fmtDateTime(t.start_date)],
                ['Closes', fmtDateTime(t.end_date)],
              ]}
            />
          </Card>
          <Card title="More">
            <div className="grid gap-1">
              <Button variant="ghost" icon={Plus} className="justify-start" to={subjects.length ? `/admin/questions/new?test=${id}&subject=${subjects[0].subject_id}` : '/admin/questions/new'}>Write a new question</Button>
              <Button variant="ghost" icon={FileText} className="justify-start" to="/admin/packages">Add to a package</Button>
              <Button variant="ghost" icon={Trash2} className="justify-start text-red-600 hover:bg-red-50" onClick={() => setModal('delete')}>Delete test</Button>
            </div>
          </Card>
        </aside>
      </div>

      {modal === 'settings' && <TestFormModal test={t} testId={id} onClose={() => setModal(null)} onSaved={() => done('Test settings saved.')} />}
      {modal === 'reorder' && <ReorderSubjectsModal testId={id} subjects={subjects} onClose={() => setModal(null)} onSaved={(c) => (c ? done('Subject order saved.') : setModal(null))} />}
      {modal === 'subject' && <AddSubjectModal testId={id} taken={subjects.map((s) => s.subject_id)} onClose={() => setModal(null)} onSaved={() => done('Subject added.')} />}
      {modal === 'attach' && <AttachQuestionsModal testId={id} subjects={subjects} attachedIds={attachedIds} onClose={() => setModal(null)} onAttached={(n) => done(`${plural(n, 'question')} attached.`)} />}
      {modal === 'assign' && <AssignStudentsModal testId={id} onClose={() => setModal(null)} />}
      {modal === 'share' && <ShareModal test={{ ...t, id }} onClose={() => setModal(null)} />}
      {modal === 'delete' && (
        <ConfirmModal
          title="Delete test?"
          message="This test will be deleted. Its questions stay in your question bank."
          onConfirm={async () => {
            await request(`${API}${id}`, { method: 'DELETE' })
            navigate('/admin/tests', { replace: true })
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.removeSubject && (
        <ConfirmModal
          title="Remove subject?"
          message={`"${modal.removeSubject.subject_name || 'This subject'}" and its ${plural(modal.removeSubject.total_qs ?? 0, 'question')} will be removed from this test. The questions stay in your question bank.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${API}removeSubject/${id}`, { method: 'POST', body: { subject_id: modal.removeSubject.subject_id } })
            done('Subject removed.')
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.removeMany && (
        <ConfirmModal
          title={`Remove ${plural(modal.removeMany.length, 'question')}?`}
          message="The selected questions will be removed from this test. They stay in your question bank."
          confirmLabel="Remove"
          onConfirm={async () => {
            const r = await request(`${API}detachquestions/${id}`, { method: 'POST', body: { items: modal.removeMany.map((x) => ({ subject_id: x.subject_id, question_id: x.qid })) } })
            setPicked([])
            done(r?.msg || `${plural(modal.removeMany.length, 'question')} removed.`)
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.removeQuestion && (
        <ConfirmModal
          title="Remove question?"
          message="The question will be removed from this test. It stays in your question bank."
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${API}detachquestion/${id}`, { method: 'POST', body: { subject_id: modal.subjectId, question_id: modal.removeQuestion.qid } })
            done('Question removed.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

