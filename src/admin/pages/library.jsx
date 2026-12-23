// Packages, books, documents and categories.
// Backend: packageController.py (/api/admin/packages), ebookController.py (/api/admin/ebooks),
// miscController.py (/api/admin/misc: documents, category, courses, subjects).
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardList, Eye, EyeOff, FileText, FolderOpen, FolderPlus, Image as ImageIcon, Package, Pencil, Plus, Send, Settings, Tags, Trash2, Upload, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'

import { openFile, request } from '../api/client'
import { useSession } from '../auth/auth'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FileField, FormModal, LoadError, PageNotice, PickModal } from '../components/dialogs'
import RichText from '../components/RichText'
import {
  Badge,
  Button,
  Card,
  DropZone,
  EmptyState,
  Field,
  IconButton,
  Input,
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
  Textarea,
  Toolbar,
  cx,
} from '../components/ui'
import { fmtDate, idOf, money, plural, truthyStatus, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'

const PKG = '/api/admin/packages/'
const CAT = '/api/admin/misc/category'
const COVER_GRADIENTS = ['from-blue-500 to-indigo-600', 'from-emerald-500 to-teal-600', 'from-purple-500 to-fuchsia-600', 'from-amber-500 to-orange-600', 'from-rose-500 to-pink-600', 'from-cyan-500 to-sky-600']
const gradientFor = (id) => COVER_GRADIENTS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COVER_GRADIENTS.length]
const pkgStatus = (p) => (p?.status === 'published' ? 'Published' : 'Draft')
const numOrNull = (v) => (v === '' || v == null ? null : Number(v))

/** Rows of one category_type (packages / documents / course / subjects…). */
function useCategories(type) {
  const res = useApi(`${CAT}/`, type ? { category_type: type } : undefined)
  return { res, rows: withIds(res.stale?.results) }
}

/** A <select> of a category type with a "+ New" button that creates one in place. */
function CategorySelect({ type, value, onChange, noneLabel = 'No category' }) {
  const { res, rows } = useCategories(type)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  async function add() {
    if (!name.trim()) return
    try {
      const r = await request(CAT, { method: 'POST', body: { title: name.trim(), category_type: type, status: '1' } })
      res.reload()
      onChange(idOf(r?.data?._id ?? r?.data?.id))
      setAdding(false)
      setName('')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <div className="grid gap-1.5">
      {adding ? (
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" autoFocus onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
          <Button variant="secondary" onClick={add}>Add</Button>
          <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Select value={value || ''} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: noneLabel }, ...rows.filter((c) => truthyStatus(c.status) || c.id === value).map((c) => ({ value: c.id, label: c.title }))]} />
          <Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>New</Button>
        </div>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  )
}

/* ================= Packages ================= */

/** A titled group of fields in a two-column grid (package form). */
const Section = ({ title, children }) => (
  <fieldset className="grid gap-4 sm:grid-cols-2">
    <legend className="mb-3 w-full border-b border-line pb-2 text-xs font-bold tracking-wide text-ink-2 uppercase">{title}</legend>
    {children}
  </fieldset>
)

function PackageFormModal({ pkg, onClose, onSaved }) {
  const editing = !!pkg
  const courses = useApi(editing ? '/api/admin/misc/courses/' : null)
  const subjects = useApi(editing ? '/api/admin/misc/subjects/' : null)
  const [f, setF] = useState(() => ({
    name: pkg?.name ?? '',
    description: pkg?.description ?? '',
    status: pkg?.status === 'published' ? 'published' : 'draft',
    price: pkg?.price ?? 0,
    mrp: pkg?.mrp ?? '',
    validityDays: pkg?.validity_days ?? '',
    categoryId: idOf(pkg?.category_id),
    courseId: idOf(pkg?.course_id),
    subjectId: idOf(pkg?.subject_id),
    highlights: (pkg?.highlights || []).join('\n'),
    cover_image: pkg?.cover_image ?? '',
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  async function submit() {
    if (!f.name.trim()) throw new Error('Enter a package name.')
    const body = {
      name: f.name.trim(),
      description: f.description,
      status: f.status,
      price: Number(f.price) || 0,
      mrp: numOrNull(f.mrp),
      validityDays: numOrNull(f.validityDays),
      categoryId: f.categoryId || null,
      highlights: f.highlights.split('\n').map((h) => h.trim()).filter(Boolean),
      cover_image: f.cover_image,
    }
    if (editing) {
      await request(`${PKG}${idOf(pkg._id)}`, { method: 'PUT', body: { ...body, courseId: f.courseId || null, subjectId: f.subjectId || null } })
      onSaved(idOf(pkg._id))
    } else {
      const r = await request(PKG, { method: 'POST', body })
      onSaved(idOf(r?.results?._id))
    }
  }

  const courseRows = withIds(courses.stale?.results)
  const subjectRows = withIds(subjects.stale?.results).filter((s) => !f.courseId || !s.course_id || idOf(s.course_id) === f.courseId)
  const price = Number(f.price) || 0
  const mrp = Number(f.mrp) || 0
  const off = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
  const rupee = 'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-2'

  return (
    <FormModal title={editing ? 'Package settings' : 'Create package'} size="lg" submitLabel={editing ? 'Save' : 'Create package'} onSubmit={submit} onClose={onClose}>
      <div className="grid gap-6">
        <Section title="Package details">
          <Field label="Package name" required className="sm:col-span-2"><Input value={f.name} onChange={set('name')} placeholder="e.g. JEE Main 2027 Mock Test Series" autoFocus /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set('description')} /></Field>
          <Field label="Category"><CategorySelect type="packages" value={f.categoryId} onChange={(v) => setF((p) => ({ ...p, categoryId: v }))} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft (hidden from students)' }, { value: 'published', label: 'Published' }]} /></Field>
          {editing && (
            <>
              <Field label="Course"><Select value={f.courseId} onChange={set('courseId')} options={[{ value: '', label: 'No course' }, ...courseRows.map((c) => ({ value: c.id, label: c.title }))]} /></Field>
              <Field label="Subject"><Select value={f.subjectId} onChange={set('subjectId')} options={[{ value: '', label: 'No subject' }, ...subjectRows.map((s) => ({ value: s.id, label: s.title }))]} /></Field>
            </>
          )}
        </Section>

        <Section title="Pricing">
          <Field label="Price" hint="Enter 0 for a free package">
            <div className="relative"><span className={rupee}>₹</span><Input type="number" min="0" value={f.price} onChange={set('price')} className="pl-7" /></div>
          </Field>
          <Field label="Original price (MRP)" hint={off ? `Students see ${off}% off` : 'Optional, shown struck through'}>
            <div className="relative"><span className={rupee}>₹</span><Input type="number" min="0" value={f.mrp} onChange={set('mrp')} placeholder="Optional" className="pl-7" /></div>
          </Field>
          <Field label="Validity (days)" hint="Leave blank for lifetime access"><Input type="number" min="1" value={f.validityDays} onChange={set('validityDays')} placeholder="Lifetime" /></Field>
        </Section>

        <Section title="Cover & highlights">
          <Field label="Cover image" className="sm:col-span-2"><FileField endpoint={`${PKG}upload`} value={f.cover_image} onChange={(url) => setF((p) => ({ ...p, cover_image: url }))} /></Field>
          <Field label="Highlights" hint="One per line, shown on the package card" className="sm:col-span-2"><Textarea rows={3} value={f.highlights} onChange={set('highlights')} placeholder={'24 full mock tests\nDetailed solutions'} /></Field>
        </Section>
      </div>
    </FormModal>
  )
}

const LOGO_TONES = ['bg-brand-soft text-brand', 'bg-green-50 text-green-700', 'bg-amber-50 text-amber-700', 'bg-purple-50 text-purple-700', 'bg-red-50 text-red-700']

/** Round logo for a package card: its cover image if it has one, else the exam's initials on a coloured circle. */
function PackageLogo({ p }) {
  if (p.cover_image) return <img src={p.cover_image} alt="" className="size-14 shrink-0 rounded-full border border-line object-cover" />
  const label = String(p.exam_name || p.name || '?')
  const words = label.split(/[\s/()\-—&,]+/).filter(Boolean)
  const first = words[0] || '?'
  const initials = /^[A-Z0-9]{2,5}$/.test(first) ? first : words.slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  const tone = LOGO_TONES[[...label].reduce((n, c) => n + c.charCodeAt(0), 0) % LOGO_TONES.length]
  return <div className={cx('grid size-14 shrink-0 place-items-center rounded-full text-sm font-extrabold tracking-tight', tone)}>{initials}</div>
}

export function PackagesPage() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [courseId, setCourseId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(JSON.stringify([search, status, courseId, categoryId]))
  const [creating, setCreating] = useState(false)
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const { rows: cats } = useCategories('packages')
  const res = useApi(PKG, { page, size: 12, search, status, course_id: courseId, category_id: categoryId })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.data)

  return (
    <>
      <PageHeader preview={false} title="Packages" subtitle="Bundle tests, documents and books for students to buy or join." actions={<Button icon={Plus} onClick={() => setCreating(true)}>Create package</Button>} />
      <LoadError res={res} what="packages" />
      <Toolbar>
        <SearchInput placeholder="Search packages" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-40" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />
        <Select className="sm:w-44" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
        <Select className="sm:w-44" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{ value: '', label: 'All categories' }, { value: 'none', label: 'No category' }, ...cats.map((c) => ({ value: c.id, label: c.title }))]} />
      </Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading packages…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Package} title="No packages found" text="Create a package and add tests, documents and books to it." action={<Button icon={Plus} onClick={() => setCreating(true)}>Create package</Button>} />
      ) : (
        <>
          <div className={cx('grid gap-3 md:grid-cols-2 xl:grid-cols-3', res.loading && 'opacity-60')}>
            {rows.map((p) => (
              <Link key={p.id} to={`/admin/packages/${p.id}`} className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4 shadow-sm shadow-ink/5 transition hover:border-brand/40 hover:shadow-lg">
                <PackageLogo p={p} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="truncate font-bold group-hover:text-brand" title={p.name}>{p.name || 'Untitled package'}</div>
                    <StatusBadge status={pkgStatus(p)} />
                  </div>
                  <div className="mt-0.5 truncate text-xs text-ink-2">
                    {[plural(p.test_count ?? 0, 'test'), p.course_title, p.category_title, p.validity_days ? `${p.validity_days} days` : 'Lifetime'].filter(Boolean).join(' · ')}
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    {Number(p.price) ? <><b className="text-sm">{money(p.price)}</b>{p.mrp > p.price && <s className="text-xs text-ink-2">{money(p.mrp)}</s>}</> : <b className="text-sm text-green-600">Free</b>}
                  </div>
                </div>
                <ChevronRight className="size-5 shrink-0 text-ink-2 transition group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            ))}
          </div>
          {(shown?.total ?? 0) > 12 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={12} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
      {creating && <PackageFormModal onClose={() => setCreating(false)} onSaved={(id) => navigate(`/admin/packages/${id}`)} />}
    </>
  )
}

function PackageStudents({ pkgId, onNotice }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [selected, setSelected] = useSelection(`${search}|${page}`)
  const [enrolling, setEnrolling] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const res = useApi(`${PKG}${pkgId}/students`, { page, size: 20, search })
  const shown = res.data ?? res.stale
  return (
    <>
      <Toolbar>
        <SearchInput placeholder="Search students…" value={text} onChange={(e) => setText(e.target.value)} />
        {selected.length > 0 && <Button variant="danger" icon={Trash2} onClick={() => setConfirm(selected)}>Remove {selected.length}</Button>}
        <Button icon={UserPlus} onClick={() => setEnrolling(true)}>Enroll students</Button>
      </Toolbar>
      <LoadError res={res} what="enrolled students" />
      <Table
        selectable
        selected={selected}
        onSelect={setSelected}
        loading={res.loading}
        rows={withIds(shown?.data)}
        empty="No students enrolled yet."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Link to={`/admin/students/${r.id}`}><Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email || 'Unnamed'} sub={r.email} /></Link> },
          { key: 'mobile', label: 'Mobile', render: (r) => r.mobile || '—' },
          { key: 'join', label: 'Enrolled', render: (r) => fmtDate(r.join_date) },
          { key: 'a', label: '', align: 'right', render: (r) => <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => setConfirm([r.id])} /> },
        ]}
      />
      {enrolling && (
        <PickModal
          title="Enroll students"
          path="/api/admin/students/"
          query={(p, q) => ({ page: p, limit: 10, search: q, for_package: pkgId })}
          rows={(d) => withIds(d.results)}
          total={(d) => d.total}
          searchPlaceholder="Search by name, email or mobile"
          submitLabel="Enroll"
          columns={[{ key: 'name', label: 'Student', render: (r) => <Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email} sub={r.email} /> }]}
          onSubmit={async (ids) => {
            const r = await request(`${PKG}${pkgId}/students/bulk-enroll`, { method: 'POST', body: { student_ids: ids } })
            setEnrolling(false)
            const added = r?.results?.enrolled ?? r?.results?.added ?? ids.length
            onNotice({ tone: 'success', text: `${plural(added, 'student')} enrolled.` })
            res.reload()
          }}
          onClose={() => setEnrolling(false)}
        />
      )}
      {confirm && (
        <ConfirmModal
          title="Remove from package?"
          message={`${plural(confirm.length, 'student')} will lose access to this package.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${PKG}${pkgId}/students/bulk-remove`, { method: 'POST', body: { student_ids: confirm } })
            setConfirm(null)
            setSelected([])
            onNotice({ tone: 'success', text: `${plural(confirm.length, 'student')} removed.` })
            res.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

/** What the "Add …" button of each content tab picks from, and how it is attached. */
const CONTENT = {
  tests: {
    label: 'Tests',
    noun: 'test',
    path: '/api/admin/tests/',
    query: (page, search) => ({ page, size: 10, search }),
    rows: (d) => withIds(d.data),
    total: (d) => d.total,
    body: (ids) => ({ test_ids: ids }),
    columns: [
      { key: 'test_name', label: 'Test', render: (r) => <b>{r.test_name || 'Untitled test'}</b> },
      { key: 'q', label: 'Questions', render: (r) => r.total_qs ?? 0 },
      { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status === 'published' ? 'Published' : 'Draft'} /> },
    ],
  },
  documents: {
    label: 'Documents',
    noun: 'document',
    path: '/api/admin/misc/documents/',
    query: () => undefined,
    rows: (d) => withIds(d.results),
    body: (ids) => ({ document_ids: ids }),
    columns: [{ key: 'title', label: 'Document', render: (r) => <b>{r.title}</b> }, { key: 'cat', label: 'Category', render: (r) => r.category_title || '—' }],
  },
  books: {
    label: 'Books',
    noun: 'book',
    path: '/api/admin/ebooks/',
    query: (page, search) => ({ page, limit: 10, search }),
    rows: (d) => withIds(d.results),
    total: (d) => d.total,
    body: (ids) => ({ book_ids: ids }),
    columns: [{ key: 'title', label: 'Book', render: (r) => <b>{r.title}</b> }, { key: 'author', label: 'Author', render: (r) => r.author || '—' }],
  },
}

/** One row in the package's content list. */
function ContentRow({ icon: Icon, tone, title, to, href, meta, badge, onRemove }) {
  const Title = to ? Link : href ? 'a' : 'span'
  const linkProps = to ? { to } : href ? { href, target: '_blank', rel: 'noreferrer' } : {}
  return (
    <li className="group flex items-center gap-3 px-4 py-3 transition hover:bg-page/60 sm:px-5">
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', tone)}><Icon className="size-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <Title {...linkProps} className={cx('block truncate font-semibold', (to || href) && 'hover:text-brand')}>{title}</Title>
        {meta && <div className="truncate text-xs text-ink-2">{meta}</div>}
      </div>
      {badge}
      <IconButton icon={Trash2} label="Remove from package" tone="danger" onClick={onRemove} />
    </li>
  )
}

/** Tests live inside folders (which can nest). Top level only holds folders; tests added before folders existed show as "Not in a folder". */
function FolderTests({ folders, tests, folder, setFolder, totalQuestions, onNewFolder, onAddTests, onRename, onDeleteFolder, onRemoveTest }) {
  const byId = new Map(folders.map((f) => [f._id, f]))
  const current = folder && byId.get(folder) ? folder : null
  const trail = []
  for (let f = current && byId.get(current); f; f = f.parent_id && byId.get(f.parent_id)) trail.unshift(f)
  const subFolders = folders.filter((f) => (f.parent_id || null) === current)
  const here = tests.filter((t) => (t.folder_id && byId.has(t.folder_id) ? t.folder_id : null) === current)
  const inside = (fid) => {
    const ids = new Set([fid])
    let grew = true
    while (grew) {
      grew = false
      folders.forEach((f) => { if (ids.has(f.parent_id) && !ids.has(f._id)) { ids.add(f._id); grew = true } })
    }
    return tests.filter((t) => ids.has(t.folder_id)).length
  }
  const empty = !subFolders.length && !here.length
  return (
    <Card
      padded={false}
      title={`Tests${totalQuestions ? ` · ${plural(totalQuestions, 'question')}` : ''}`}
      actions={
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={FolderPlus} onClick={onNewFolder}>New folder</Button>
          {current && <Button size="sm" icon={Plus} onClick={onAddTests}>Add tests</Button>}
        </div>
      }
    >
      <nav className="flex flex-wrap items-center gap-1 border-b border-line px-4 py-2.5 text-sm sm:px-5" aria-label="Folder path">
        <button type="button" onClick={() => setFolder(null)} className={cx('font-semibold', current ? 'text-ink-2 hover:text-brand' : 'text-ink')}>All folders</button>
        {trail.map((f, i) => (
          <span key={f._id} className="inline-flex items-center gap-1">
            <ChevronRight className="size-3.5 text-ink-2" />
            <button type="button" onClick={() => setFolder(f._id)} className={cx('font-semibold', i === trail.length - 1 ? 'text-ink' : 'text-ink-2 hover:text-brand')}>{f.name}</button>
          </span>
        ))}
      </nav>
      {empty ? (
        <div className="grid place-items-center gap-2 px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><FolderOpen className="size-7" /></span>
          <b>{current ? 'This folder is empty' : 'No folders yet'}</b>
          <p className="max-w-sm text-sm text-ink-2">{current ? 'Add tests here, or create a folder inside it to organise further.' : 'Create a folder first, then add tests inside it. Folders can hold other folders.'}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" icon={FolderPlus} onClick={onNewFolder}>New folder</Button>
            {current && <Button icon={Plus} onClick={onAddTests}>Add tests</Button>}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {subFolders.map((f) => (
            <li key={f._id} className="group flex items-center gap-3 px-4 py-3 transition hover:bg-page/60 sm:px-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600"><FolderOpen className="size-[18px]" /></span>
              <button type="button" onClick={() => setFolder(f._id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold hover:text-brand">{f.name}</span>
                <span className="block truncate text-xs text-ink-2">{plural(folders.filter((c) => c.parent_id === f._id).length, 'folder')} · {plural(inside(f._id), 'test')}</span>
              </button>
              <IconButton icon={Pencil} label="Rename folder" tone="brand" onClick={() => onRename(f)} />
              <IconButton icon={Trash2} label="Delete folder" tone="danger" onClick={() => onDeleteFolder(f, inside(f._id))} />
            </li>
          ))}
          {here.map((t) => (
            <ContentRow
              key={t.id}
              icon={ClipboardList}
              tone="bg-brand-soft text-brand"
              title={t.test_name || 'Untitled test'}
              to={`/admin/tests/${t.id}`}
              meta={[current ? null : 'Not in a folder', plural(t.total_qs ?? 0, 'question'), t.time_limit ? `${t.time_limit} min` : null].filter(Boolean).join(' · ')}
              badge={<StatusBadge status={t.status === 'published' ? 'Published' : 'Draft'} />}
              onRemove={() => onRemoveTest(t)}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}

function FolderFormModal({ folder, onSubmit, onClose }) {
  const [name, setName] = useState(folder?.name ?? '')
  return (
    <FormModal title={folder?.rename ? 'Rename folder' : 'New folder'} submitLabel={folder?.rename ? 'Save' : 'Create'} onClose={onClose} onSubmit={() => onSubmit(name.trim())}>
      <Field label="Folder name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Physics" autoFocus /></Field>
    </FormModal>
  )
}

export function PackageDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(`${PKG}${id}`)
  const enrolled = useApi(`${PKG}${id}/students`, { size: 1 })
  const [tab, setTab] = useState('tests')
  const [modal, setModal] = useState(null) // settings | delete | pick | {remove: {kind, item}}
  const [notice, setNotice] = useState(null)
  const [publishing, setPublishing] = useState(false)
  const [folder, setFolder] = useState(null) // folder open in the Tests tab (null = top level)
  const p = res.data?.results ?? res.stale?.results
  if (!p) return <DetailState res={res} back={{ to: '/admin/packages', label: 'Packages' }} what="this package" icon={Package} />

  const studentsTotal = enrolled.stale?.total
  const published = p.status === 'published'
  const price = Number(p.price) || 0
  const discount = p.mrp > price && price > 0 ? Math.round((1 - price / p.mrp) * 100) : 0
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  const missing = p.missing || {}
  const missingCount = (missing.tests?.length || 0) + (missing.documents?.length || 0) + (missing.books?.length || 0)
  const contentRows = (kind) => withIds(p[kind])
  const counts = { tests: (p.tests || []).length, documents: (p.documents || []).length, books: (p.books || []).length }
  const totalQuestions = (p.tests || []).reduce((a, t) => a + (Number(t.total_qs) || 0), 0)

  async function togglePublish() {
    setPublishing(true)
    try {
      await request(`${PKG}${id}`, { method: 'PUT', body: { status: published ? 'draft' : 'published' } })
      done(published ? 'Package moved back to drafts. Students can no longer find it.' : 'Package published. Students can now find and join it.')
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setPublishing(false)
    }
  }

  // What still needs doing before the package is worth selling.
  const checklist = [
    ['Cover image', !!p.cover_image],
    ['Description', !!(p.description || '').trim()],
    ['At least one test, document or book', counts.tests + counts.documents + counts.books > 0],
    ['Highlights for the package card', (p.highlights || []).length > 0],
    ['Published', published],
  ]
  const ready = checklist.filter(([, ok]) => ok).length

  const NAV = [
    { id: 'tests', label: 'Tests', icon: ClipboardList, count: counts.tests, tone: 'bg-brand-soft text-brand' },
    { id: 'documents', label: 'Documents', icon: FileText, count: counts.documents, tone: 'bg-red-50 text-red-600' },
    { id: 'books', label: 'Books', icon: BookOpen, count: counts.books, tone: 'bg-amber-50 text-amber-600' },
    { id: 'students', label: 'Students', icon: Users, count: studentsTotal ?? '…', tone: 'bg-green-50 text-green-600' },
  ]

  return (
    <>
      {/* ---------- hero ---------- */}
      <section className="relative mb-5 overflow-hidden rounded-[22px] text-white shadow-xl shadow-ink/10">
        <div className="absolute inset-0">
          {p.cover_image ? <img src={p.cover_image} alt="" className="size-full object-cover" /> : <div className={cx('size-full bg-linear-135', gradientFor(id))} />}
          <div className="absolute inset-0 bg-linear-to-r from-ink/90 via-ink/70 to-ink/30" />
        </div>
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <Link to="/admin/packages" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-white/75 hover:text-white"><ChevronLeft className="size-4" /> Packages</Link>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold', published ? 'bg-green-400/20 text-green-200 ring-1 ring-green-300/40' : 'bg-white/15 text-white/85 ring-1 ring-white/25')}>
                <span className="size-1.5 rounded-full bg-current" />{published ? 'Published' : 'Draft'}
              </span>
              {p.category_title && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/25">{p.category_title}</span>}
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/25">{p.validity_days ? `${p.validity_days}-day access` : 'Lifetime access'}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{p.name || 'Untitled package'}</h1>
            <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-white/80">{p.description || 'No description yet — add one so students know what they get.'}</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex items-baseline gap-2">
              {price ? <span className="text-3xl font-extrabold">{money(price)}</span> : <span className="text-3xl font-extrabold text-green-300">Free</span>}
              {p.mrp > price && <s className="text-white/60">{money(p.mrp)}</s>}
              {discount > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-ink">{discount}% off</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={togglePublish} disabled={publishing} className={cx('inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:opacity-60', published ? 'bg-white/15 text-white ring-1 ring-white/30 hover:bg-white/25' : 'bg-accent text-ink hover:brightness-105')}>
                {published ? <EyeOff className="size-4" /> : <Send className="size-4" />}
                {publishing ? 'Saving…' : published ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" onClick={() => setModal('settings')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-ink transition hover:bg-white/90">
                <Settings className="size-4" /> Edit package
              </button>
              <button type="button" onClick={() => setModal('delete')} aria-label="Delete package" title="Delete package" className="grid size-10 place-items-center rounded-xl bg-white/10 text-white/80 ring-1 ring-white/25 transition hover:bg-red-500 hover:text-white">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      {missingCount > 0 && <PageNotice notice={{ tone: 'info', text: `${plural(missingCount, 'item')} in this package no longer exist${missingCount === 1 ? 's' : ''} (deleted elsewhere). They are hidden from students.` }} />}

      {/* ---------- section tiles (act as tabs) ---------- */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4" role="tablist" aria-label="Package contents">
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            role="tab"
            aria-selected={tab === n.id}
            onClick={() => setTab(n.id)}
            className={cx('flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-sm shadow-ink/5 transition sm:p-4', tab === n.id ? 'border-brand ring-2 ring-brand/15' : 'border-line hover:border-brand/40')}
          >
            <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl sm:size-11', n.tone)}><n.icon className="size-5" /></span>
            <span className="min-w-0">
              <span className="block text-xl font-extrabold tabular-nums">{n.count}</span>
              <span className="block truncate text-xs font-semibold text-ink-2">{n.label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        {/* ---------- main panel ---------- */}
        <div className="min-w-0">
          {tab === 'students' ? (
            <Card title="Enrolled students">
              <PackageStudents pkgId={id} onNotice={(n) => { setNotice(n); enrolled.reload() }} />
            </Card>
          ) : tab === 'tests' ? (
            <FolderTests
              folders={p.folders || []}
              tests={contentRows('tests')}
              folder={folder}
              setFolder={setFolder}
              totalQuestions={totalQuestions}
              onNewFolder={() => setModal({ folderForm: { parent_id: folder } })}
              onAddTests={() => setModal('pick')}
              onRename={(f) => setModal({ folderForm: { ...f, rename: true } })}
              onDeleteFolder={(f, n) => setModal({ delFolder: { f, n } })}
              onRemoveTest={(t) => setModal({ remove: { kind: 'tests', item: t } })}
            />
          ) : (
            <Card
              padded={false}
              title={`${CONTENT[tab].label}${tab === 'tests' && totalQuestions ? ` · ${plural(totalQuestions, 'question')}` : ''}`}
              actions={
                <div className="flex gap-2">
                  {tab === 'documents' && <Button size="sm" variant="secondary" icon={Upload} onClick={() => setModal('upload')}>Upload file</Button>}
                  <Button size="sm" icon={Plus} onClick={() => setModal('pick')}>{tab === 'documents' ? 'Add from library' : `Add ${CONTENT[tab].label.toLowerCase()}`}</Button>
                </div>
              }
            >
              {contentRows(tab).length === 0 ? (
                <div className="grid place-items-center gap-2 px-6 py-14 text-center">
                  <span className={cx('grid size-14 place-items-center rounded-2xl', NAV.find((n) => n.id === tab).tone)}>{(() => { const I = NAV.find((n) => n.id === tab).icon; return <I className="size-7" /> })()}</span>
                  <b>No {CONTENT[tab].label.toLowerCase()} yet</b>
                  <p className="max-w-sm text-sm text-ink-2">{tab === 'tests' ? 'Add tests from your test library. Students who join get every test in the package.' : tab === 'documents' ? 'Upload a PDF, image or text file, or add one from your documents library.' : 'Add e-books from your library or the store.'}</p>
                  <div className="mt-2 flex gap-2">
                    {tab === 'documents' && <Button variant="secondary" icon={Upload} onClick={() => setModal('upload')}>Upload file</Button>}
                    <Button icon={Plus} onClick={() => setModal('pick')}>{tab === 'documents' ? 'Add from library' : `Add ${CONTENT[tab].label.toLowerCase()}`}</Button>
                  </div>
                </div>
              ) : tab === 'books' ? (
                <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:p-5 lg:grid-cols-4">
                  {contentRows('books').map((b) => (
                    <div key={b.id} className="group relative">
                      <div className={cx('relative grid aspect-[3/4] place-items-center overflow-hidden rounded-xl p-3 text-center shadow-md', !b.cover_image && `bg-linear-135 ${gradientFor(b.id)}`)}>
                        {b.cover_image ? <img src={b.cover_image} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="text-sm font-bold text-white drop-shadow">{b.title}</span>}
                        <span className="absolute top-2 right-2 rounded-lg bg-white/95 opacity-0 shadow transition group-hover:opacity-100 focus-within:opacity-100"><IconButton icon={Trash2} label="Remove from package" tone="danger" onClick={() => setModal({ remove: { kind: 'books', item: b } })} /></span>
                      </div>
                      <div className="mt-2 truncate text-sm font-semibold">{b.title || 'Untitled'}</div>
                      <div className="flex items-center gap-1.5 truncate text-xs text-ink-2">{b.author || '—'}{b.shared && <Badge tone="purple">Store</Badge>}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {tab === 'tests'
                    ? contentRows('tests').map((t) => (
                        <ContentRow
                          key={t.id}
                          icon={ClipboardList}
                          tone="bg-brand-soft text-brand"
                          title={t.test_name || 'Untitled test'}
                          to={`/admin/tests/${t.id}`}
                          meta={[plural(t.total_qs ?? 0, 'question'), t.time_limit ? `${t.time_limit} min` : null].filter(Boolean).join(' · ')}
                          badge={<StatusBadge status={t.status === 'published' ? 'Published' : 'Draft'} />}
                          onRemove={() => setModal({ remove: { kind: 'tests', item: t } })}
                        />
                      ))
                    : contentRows('documents').map((d) => (
                        <ContentRow
                          key={d.id}
                          icon={d.type === 'image' ? ImageIcon : FileText}
                          tone={d.type === 'image' ? 'bg-purple-50 text-purple-600' : d.type === 'txt' ? 'bg-slate-100 text-slate-600' : 'bg-red-50 text-red-600'}
                          title={d.title || 'Untitled'}
                          href={d.file_url}
                          meta={d.file_url ? `${d.type === 'image' ? 'Image' : d.type === 'txt' ? 'Text file' : 'PDF'} · opens in a new tab` : 'No file'}
                          onRemove={() => setModal({ remove: { kind: 'documents', item: d } })}
                        />
                      ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {/* ---------- sidebar ---------- */}
        <aside className="grid content-start gap-4">
          <Card title="Pricing & access" actions={<IconButton icon={Pencil} label="Edit price & validity" tone="brand" onClick={() => setModal('settings')} />}>
            <dl className="grid gap-2.5 text-sm">
              {[
                ['Price', price ? money(price) : 'Free'],
                ['Original price', p.mrp ? money(p.mrp) : '—'],
                ['Access', p.validity_days ? `${p.validity_days} days from joining` : 'Lifetime'],
                ['Enrolled students', studentsTotal ?? '…'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0"><dt className="text-ink-2">{k}</dt><dd className="font-semibold">{v}</dd></div>
              ))}
            </dl>
          </Card>

          <Card title="Highlights" actions={<IconButton icon={Pencil} label="Edit highlights" tone="brand" onClick={() => setModal('settings')} />}>
            {(p.highlights || []).length ? (
              <ul className="grid gap-2 text-sm">
                {p.highlights.map((h) => <li key={h} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />{h}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">Short selling points shown on the package card, eg. “24 full mock tests”. <button type="button" className="font-semibold text-brand hover:underline" onClick={() => setModal('settings')}>Add highlights</button></p>
            )}
          </Card>

          <Card title="Ready to sell" actions={<span className="text-xs font-bold text-ink-2 tabular-nums">{ready}/{checklist.length}</span>}>
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-page"><div className={cx('h-full rounded-full transition-all', ready === checklist.length ? 'bg-green-500' : 'bg-brand')} style={{ width: `${(ready / checklist.length) * 100}%` }} /></div>
            <ul className="grid gap-2 text-sm">
              {checklist.map(([label, ok]) => (
                <li key={label} className={cx('flex items-center gap-2', ok ? 'text-ink' : 'text-ink-2')}>
                  {ok ? <CheckCircle2 className="size-4 shrink-0 text-green-600" /> : <Circle className="size-4 shrink-0 text-line" />}
                  <span className={cx(ok && 'line-through decoration-ink-2/40')}>{label}</span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      {modal === 'settings' && <PackageFormModal pkg={p} onClose={() => setModal(null)} onSaved={() => done('Package saved.')} />}
      {modal === 'delete' && (
        <ConfirmModal
          title="Delete package?"
          message="The package is deleted and enrolled students lose access to it. Its tests, documents and books are not deleted."
          onConfirm={async () => {
            await request(`${PKG}${id}`, { method: 'DELETE' })
            navigate('/admin/packages', { replace: true })
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'pick' && (
        <PickModal
          title={`Add ${CONTENT[tab].label.toLowerCase()}`}
          {...CONTENT[tab]}
          taken={new Set(contentRows(tab).map((r) => r.id))}
          onSubmit={async (ids) => {
            const body = CONTENT[tab].body(ids)
            if (tab === 'tests') body.folder_id = folder // tests are only ever added inside a folder
            await request(`${PKG}${id}/${tab}`, { method: 'POST', body })
            done(`${plural(ids.length, CONTENT[tab].noun)} added.`)
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'upload' && (
        <UploadDocumentModal
          onClose={() => setModal(null)}
          onUploaded={async (docId) => {
            if (!docId) throw new Error('Uploaded, but the server did not return the file id. Add it from the library.')
            await request(`${PKG}${id}/documents`, { method: 'POST', body: { document_ids: [docId] } })
          }}
          onSaved={() => done('File uploaded and added to this package.')}
        />
      )}
      {modal?.folderForm && (
        <FolderFormModal
          folder={modal.folderForm}
          onClose={() => setModal(null)}
          onSubmit={async (name) => {
            const f = modal.folderForm
            if (!name) throw new Error('Enter a folder name.')
            if (f.rename) await request(`${PKG}${id}/folders/${f._id}`, { method: 'PUT', body: { name } })
            else await request(`${PKG}${id}/folders`, { method: 'POST', body: { name, parent_id: f.parent_id || null } })
            done(f.rename ? 'Folder renamed.' : 'Folder created.')
          }}
        />
      )}
      {modal?.delFolder && (
        <ConfirmModal
          title="Delete folder?"
          message={`"${modal.delFolder.f.name}" and every folder inside it will be deleted${modal.delFolder.n ? `, and its ${plural(modal.delFolder.n, 'test')} will be removed from this package` : ''}. The tests themselves are not deleted.`}
          confirmLabel="Delete"
          onConfirm={async () => {
            await request(`${PKG}${id}/folders/${modal.delFolder.f._id}`, { method: 'DELETE' })
            if (folder === modal.delFolder.f._id) setFolder(null)
            done('Folder deleted.')
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.remove && (
        <ConfirmModal
          title={`Remove ${CONTENT[modal.remove.kind].noun}?`}
          message={`"${modal.remove.item.test_name || modal.remove.item.title || 'This item'}" will be removed from this package. It is not deleted.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${PKG}${id}/${modal.remove.kind}/${modal.remove.item.id}`, { method: 'DELETE' })
            done(`${cap(CONTENT[modal.remove.kind].noun)} removed.`)
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/* ================= Books ================= */
const BOOKS = '/api/admin/ebooks/'

/** Book categories: the list kept on the Categories page (category_type "ebooks") plus any name already used on a book.
 *  A book stores the category name itself, so these are names, not ids. */
const BOOK_CAT = 'ebooks'
function useBookCategories(source) {
  const managed = useCategories(BOOK_CAT)
  const used = useApi(`${BOOKS}categories`, { source }).stale?.categories ?? []
  const names = [...new Set([...managed.rows.filter((c) => truthyStatus(c.status)).map((c) => String(c.title || '').trim()), ...used])].filter(Boolean).sort((a, b) => a.localeCompare(b))
  return { names, reload: managed.res.reload }
}

async function createBookCategory(name, existing) {
  const title = name.trim()
  if (!title) throw new Error('Enter a category name.')
  const hit = existing.find((n) => n.toLowerCase() === title.toLowerCase())
  if (hit) return hit
  await request(CAT, { method: 'POST', body: { title, category_type: BOOK_CAT, status: '1' } })
  return title
}

function BookCategorySelect({ names, value, onChange, onCreated }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const options = value && !names.includes(value) ? [value, ...names] : names
  async function add() {
    try {
      const v = await createBookCategory(name, names)
      onCreated?.()
      onChange(v)
      setAdding(false)
      setName('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <div className="grid gap-1.5">
      {adding ? (
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" autoFocus onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
          <Button variant="secondary" onClick={add}>Add</Button>
          <Button variant="ghost" onClick={() => { setAdding(false); setError('') }}>Cancel</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Select value={value} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: 'Other (no category)' }, ...options.map((c) => ({ value: c, label: c }))]} />
          <Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>New</Button>
        </div>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  )
}

function NewBookCategoryModal({ names, onClose, onSaved }) {
  const [name, setName] = useState('')
  return (
    <FormModal
      title="New book category"
      submitLabel="Create category"
      onClose={onClose}
      onSubmit={async () => {
        if (names.some((n) => n.toLowerCase() === name.trim().toLowerCase())) throw new Error(`"${name.trim()}" already exists.`)
        await createBookCategory(name, names)
        onSaved(`Category "${name.trim()}" created. Pick it when you add or edit a book.`)
      }}
    >
      <Field label="Category name" required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Physics" autoFocus /></Field>
    </FormModal>
  )
}

const blankBook = {
  title: '', subtitle: '', author: '', category: '', status: 'draft', slug: '', description: '', cover_image: '', file_url: '',
  // book-store details
  isbn: '', publisher: '', edition: '', language: '', published_year: '', pages: '', tags: [], table_of_contents: '',
  sample_url: '', price: '', mrp: '', featured: false, badge: '', meta_title: '', meta_description: '',
}
const BOOK_NUMBERS = ['published_year', 'pages', 'price', 'mrp']
const BOOK_LANGUAGES = ['English', 'Hindi', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Odia', 'Urdu']
const BOOK_BADGES = [{ value: '', label: 'No badge' }, { value: 'New', label: 'New' }, { value: 'Bestseller', label: 'Bestseller' }, { value: 'Popular', label: 'Popular' }, { value: 'Limited offer', label: 'Limited offer' }]
const rupeeCls = 'pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-2'

/** Book from the API -> form values (numbers as strings for the inputs). */
const bookForm = (b) => ({
  ...Object.fromEntries(Object.keys(blankBook).map((k) => [k, b?.[k] ?? blankBook[k]])),
  ...Object.fromEntries(BOOK_NUMBERS.map((k) => [k, b?.[k] == null ? '' : String(b[k])])),
  tags: Array.isArray(b?.tags) ? b.tags : [],
  featured: !!b?.featured,
  status: b?.status === 'published' ? 'published' : 'draft',
  category: b?.category === 'Other' ? '' : b?.category ?? '',
})

function EditorCard({ title, sub, children }) {
  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-xs font-bold tracking-wide text-ink-2 uppercase">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-ink-2">{sub}</p>}
      </div>
      {children}
    </Card>
  )
}

/** Type a tag and press Enter or comma; click × to remove. */
function TagsInput({ value, onChange, placeholder }) {
  const [text, setText] = useState('')
  const add = () => {
    const parts = text.split(',').map((t) => t.trim()).filter(Boolean)
    const next = [...value]
    for (const t of parts) if (!next.some((o) => o.toLowerCase() === t.toLowerCase())) next.push(t)
    onChange(next)
    setText('')
  }
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-2 py-1.5 focus-within:border-brand">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-md bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
          {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((o) => o !== t))} className="text-brand/70 hover:text-brand">×</button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add()
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
        }}
        onBlur={() => text.trim() && add()}
        placeholder={value.length ? '' : placeholder}
        className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none"
      />
    </div>
  )
}

const Counter = ({ value, max }) => <span className={cx('tabular-nums', value.length > max && 'text-amber-600')}>{value.length}/{max}</span>

/** Add / edit one book on its own page: /ebooks/new and /ebooks/:id */
export function BookEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(id ? `${BOOKS}${id}` : null)
  const loaded = id ? res.data?.results ?? res.stale?.results : null
  const { names: categories, reload: reloadCategories } = useBookCategories('mine')
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [confirm, setConfirm] = useState(false)
  if (id && !loaded) return <DetailState res={res} back={{ to: '/admin/ebooks', label: 'Books' }} what="this book" />
  const f = edit ?? bookForm(loaded)
  const setVal = (k, v) => setEdit({ ...f, [k]: v })
  const set = (k) => (e) => setVal(k, e.target.value)

  const price = f.price === '' ? null : Number(f.price)
  const mrp = f.mrp === '' ? null : Number(f.mrp)
  const off = price != null && mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
  const slugPreview = f.slug.trim() || f.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'book'

  async function save(e) {
    e?.preventDefault()
    if (!f.title.trim()) return setNotice({ tone: 'error', text: 'Enter a title.' })
    if (!f.file_url) return setNotice({ tone: 'error', text: 'Upload the book file.' })
    if (mrp != null && price != null && mrp < price) return setNotice({ tone: 'error', text: "MRP can't be lower than the selling price." })
    if (f.isbn && !/^[0-9Xx-]{10,17}$/.test(f.isbn.trim())) return setNotice({ tone: 'error', text: 'ISBN should be 10 or 13 digits (dashes allowed).' })
    setBusy(true)
    setNotice(null)
    const body = {
      ...f,
      ...Object.fromEntries(BOOK_NUMBERS.map((k) => [k, f[k] === '' ? null : Number(f[k])])),
      title: f.title.trim(),
      isbn: f.isbn.trim(),
      category: f.category.trim() || 'Other',
    }
    try {
      if (id) {
        await request(`${BOOKS}${id}`, { method: 'PUT', body })
        setEdit(null)
        res.reload()
        setNotice({ tone: 'success', text: 'Book saved.' })
      } else {
        await request(BOOKS, { method: 'POST', body })
        navigate('/admin/ebooks', { replace: true, state: { notice: 'Book added.' } })
      }
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save}>
      <PageHeader
        preview={false}
        back={{ to: '/admin/ebooks', label: 'Books' }}
        title={id ? loaded.title || 'Edit book' : 'Add book'}
        subtitle={id ? 'Everything the store shows for this book.' : 'Upload a book and fill in what the store shows.'}
        actions={
          <>
            {id && <Button variant="ghost" icon={Trash2} onClick={() => setConfirm(true)}>Delete</Button>}
            <Button variant="secondary" to="/admin/ebooks">Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Add book'}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid content-start gap-5">
          <EditorCard title="Book details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" required className="sm:col-span-2"><Input value={f.title} onChange={set('title')} placeholder="Book title" /></Field>
              <Field label="Subtitle" className="sm:col-span-2"><Input value={f.subtitle} onChange={set('subtitle')} placeholder="e.g. Complete theory with 2000+ solved problems" /></Field>
              <Field label="Author"><Input value={f.author} onChange={set('author')} placeholder="e.g. Jane Doe" /></Field>
              <Field label="Category"><BookCategorySelect names={categories} value={f.category} onChange={(v) => setVal('category', v)} onCreated={reloadCategories} /></Field>
              <Field label="Description" hint="Shown on the book page" className="sm:col-span-2"><Textarea rows={6} value={f.description} onChange={set('description')} placeholder="What the book covers and who it is for" /></Field>
              <Field label="Tags" hint="Help students find it in search. Press Enter after each." className="sm:col-span-2"><TagsInput value={f.tags} onChange={(v) => setVal('tags', v)} placeholder="e.g. JEE, Physics, Mechanics" /></Field>
              <Field label="Table of contents" hint="One chapter per line" className="sm:col-span-2"><Textarea rows={6} value={f.table_of_contents} onChange={set('table_of_contents')} placeholder={'1. Units and measurement\n2. Kinematics\n3. Laws of motion'} /></Field>
            </div>
          </EditorCard>

          <EditorCard title="Publication details">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="ISBN"><Input value={f.isbn} onChange={set('isbn')} placeholder="978-93-xxxx-xxx-x" /></Field>
              <Field label="Publisher"><Input value={f.publisher} onChange={set('publisher')} placeholder="Publisher name" /></Field>
              <Field label="Edition"><Input value={f.edition} onChange={set('edition')} placeholder="e.g. 3rd edition" /></Field>
              <Field label="Language">
                <Input list="book-languages" value={f.language} onChange={set('language')} placeholder="e.g. English" />
                <datalist id="book-languages">{BOOK_LANGUAGES.map((l) => <option key={l} value={l} />)}</datalist>
              </Field>
              <Field label="Year published"><Input type="number" min="1900" max="2100" value={f.published_year} onChange={set('published_year')} placeholder="e.g. 2026" /></Field>
              <Field label="Pages"><Input type="number" min="0" value={f.pages} onChange={set('pages')} placeholder="e.g. 420" /></Field>
            </div>
          </EditorCard>

          <EditorCard title="Search engine listing" sub="How the book page looks on Google. Left blank, the title and description are used.">
            <div className="mb-4 rounded-xl border border-line bg-page px-4 py-3">
              <div className="truncate text-xs text-emerald-700">…/books/{slugPreview}</div>
              <div className="truncate text-[15px] font-semibold text-blue-700">{f.meta_title || f.title || 'Book title'}</div>
              <div className="line-clamp-2 text-xs text-ink-2">{f.meta_description || f.description || 'Book description shows here.'}</div>
            </div>
            <div className="grid gap-4">
              <Field label="Page URL (slug)" hint="Auto-generated from the title if left blank"><Input value={f.slug} onChange={set('slug')} placeholder={slugPreview} /></Field>
              <Field label={<span className="flex justify-between">Meta title <Counter value={f.meta_title} max={60} /></span>}><Input value={f.meta_title} onChange={set('meta_title')} placeholder={f.title || 'Book title'} /></Field>
              <Field label={<span className="flex justify-between">Meta description <Counter value={f.meta_description} max={160} /></span>}><Textarea rows={3} value={f.meta_description} onChange={set('meta_description')} placeholder="One or two sentences for search results" /></Field>
            </div>
          </EditorCard>
        </div>

        <div className="grid content-start gap-5">
          <EditorCard title="Store preview">
            <div className="flex gap-3">
              <div className={cx('relative grid aspect-[3/4] w-24 shrink-0 place-items-center overflow-hidden rounded-lg p-2 text-center shadow', !f.cover_image && `bg-linear-135 ${gradientFor(id || 'new')}`)}>
                {f.cover_image ? <img src={f.cover_image} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="text-[11px] font-bold text-white">{f.title || 'Cover'}</span>}
                {f.badge && <span className="absolute top-1 left-1 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-ink">{f.badge}</span>}
              </div>
              <div className="min-w-0 text-sm">
                <div className="line-clamp-2 font-bold">{f.title || 'Book title'}</div>
                {f.author && <div className="truncate text-xs text-ink-2">by {f.author}</div>}
                <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                  {price ? <b className="text-base">₹{price}</b> : <b className="text-base text-emerald-600">Free</b>}
                  {off > 0 && <><s className="text-xs text-ink-2">₹{mrp}</s><span className="text-xs font-semibold text-emerald-600">{off}% off</span></>}
                </div>
                <div className="mt-1 text-xs text-ink-2">{[f.language, f.pages && `${f.pages} pages`, f.edition].filter(Boolean).join(' · ')}</div>
              </div>
            </div>
          </EditorCard>

          <EditorCard title="Publish">
            <div className="grid gap-4">
              <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft (hidden from the store)' }, { value: 'published', label: 'Published' }]} /></Field>
              <Field label="Badge" hint="Ribbon on the book cover"><Select value={f.badge} onChange={set('badge')} options={BOOK_BADGES} /></Field>
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" checked={f.featured} onChange={(e) => setVal('featured', e.target.checked)} className="mt-0.5 size-4 accent-brand" />
                <span><b>Featured book</b><br /><span className="text-xs text-ink-2">Show it first on the store home page.</span></span>
              </label>
            </div>
          </EditorCard>

          <EditorCard title="Pricing" sub="Leave the price empty for a free book.">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Selling price"><div className="relative"><span className={rupeeCls}>₹</span><Input type="number" min="0" step="any" value={f.price} onChange={set('price')} placeholder="Free" className="pl-7" /></div></Field>
              <Field label="MRP"><div className="relative"><span className={rupeeCls}>₹</span><Input type="number" min="0" step="any" value={f.mrp} onChange={set('mrp')} placeholder="Optional" className="pl-7" /></div></Field>
            </div>
            {off > 0 && <p className="mt-2 text-xs font-semibold text-emerald-600">Students see {off}% off.</p>}
            {mrp != null && price != null && mrp < price && <p className="mt-2 text-xs font-semibold text-red-600">MRP is lower than the selling price.</p>}
          </EditorCard>

          <EditorCard title="Files">
            <div className="grid gap-4">
              <Field label="Book file" required hint="PDF, up to 5 MB"><FileField endpoint={`${BOOKS}upload`} accept=".pdf,application/pdf" image={false} value={f.file_url} onChange={(url) => setVal('file_url', url)} label="Upload file" /></Field>
              <Field label="Free sample" hint="A few pages anyone can read before buying (PDF, up to 5 MB)"><FileField endpoint={`${BOOKS}upload`} accept=".pdf,application/pdf" image={false} value={f.sample_url} onChange={(url) => setVal('sample_url', url)} label="Upload sample" /></Field>
              <Field label="Cover image" hint="JPG or PNG, 3:4, up to 5 MB"><FileField endpoint={`${BOOKS}upload`} accept="image/png,image/jpeg" value={f.cover_image} onChange={(url) => setVal('cover_image', url)} /></Field>
            </div>
          </EditorCard>
        </div>
      </div>
      {confirm && (
        <ConfirmModal
          title="Delete book?"
          message={`"${loaded.title}" will be deleted and removed from any package it is in.`}
          onConfirm={async () => {
            await request(`${BOOKS}${id}`, { method: 'DELETE' })
            navigate('/admin/ebooks', { replace: true, state: { notice: 'Book deleted.' } })
          }}
          onClose={() => setConfirm(false)}
        />
      )}
    </form>
  )
}

const BOOK_PAGE_SIZES = [10, 20, 50, 100]
const BOOK_VIEW_KEY = 'admin.booksView'

/** ₹ price / MRP / % off, or Free. */
function BookPrice({ b, size = 'sm' }) {
  const price = Number(b.price) || 0
  const mrp = Number(b.mrp) || 0
  const off = price && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      {price ? <b className={size === 'lg' ? 'text-base' : 'text-sm'}>₹{price.toLocaleString('en-IN')}</b> : <b className="text-sm text-emerald-600">Free</b>}
      {off > 0 && <><s className="text-xs text-ink-2">₹{mrp.toLocaleString('en-IN')}</s><span className="text-xs font-semibold text-emerald-600">{off}% off</span></>}
    </span>
  )
}

const bookMeta = (b) => [b.pages && `${b.pages} pages`, b.language, b.file_type && String(b.file_type).toUpperCase()].filter(Boolean).join(' · ')

function BookCover({ b, className }) {
  return (
    <div className={cx('relative grid aspect-[3/4] place-items-center overflow-hidden rounded-lg text-center', !b.cover_image && `bg-linear-135 ${gradientFor(b.id)}`, className)}>
      {b.cover_image ? <img src={b.cover_image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <BookOpen className="size-1/3 text-white/80" />}
    </div>
  )
}

export function EbooksPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [src, setSrc] = useState('My books')
  const source = src === 'My books' ? 'mine' : 'shared'
  const mine = source === 'mine'
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [pageSize, setPageSize] = useState(20)
  const [view, setView] = useState(() => localStorage.getItem(BOOK_VIEW_KEY) || 'Grid')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(JSON.stringify([source, search, category, status, pageSize]))
  const [modal, setModal] = useState(null) // {newCat: true} | {del: book}
  const [notice, setNotice] = useState(() => (location.state?.notice ? { tone: 'success', text: location.state.notice } : null))
  const { names: categories, reload: reloadCategories } = useBookCategories(source)
  const res = useApi(BOOKS, { page, limit: pageSize, search, category, status, source })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  const total = shown?.total ?? 0
  // Counts for the stat cards (one-row queries; only the total is used).
  const allRes = useApi(BOOKS, { limit: 1, source: 'mine' })
  const pubRes = useApi(BOOKS, { limit: 1, source: 'mine', status: 'published' })
  const draftRes = useApi(BOOKS, { limit: 1, source: 'mine', status: 'draft' })
  const storeRes = useApi(BOOKS, { limit: 1, source: 'shared' })
  const count = (r) => (r.stale ? (r.stale.total ?? 0).toLocaleString('en-IN') : '—')
  const filtered = !!(search || category || status)
  const reloadAll = () => [res, allRes, pubRes, draftRes].forEach((r) => r.reload())

  async function open(b) {
    try {
      await openFile(`${BOOKS}${b.id}/stream`)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }
  const actions = (b) => (
    <span className="flex justify-end gap-0.5">
      <IconButton icon={Eye} label="Read" onClick={() => open(b)} />
      {mine && <IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => navigate(`/admin/ebooks/${b.id}`)} />}
      {mine && <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: b })} />}
    </span>
  )

  const columns = [
    {
      key: 'title',
      label: 'Book',
      render: (b) => (
        <div className="flex min-w-0 items-center gap-3">
          <BookCover b={b} className="w-10 shrink-0 shadow-sm" />
          <div className="min-w-0">
            <button type="button" onClick={() => (mine ? navigate(`/admin/ebooks/${b.id}`) : open(b))} className="block max-w-72 truncate text-left font-semibold hover:text-brand">{b.title}</button>
            <div className="truncate text-xs text-ink-2">{[b.author && `by ${b.author}`, b.publisher].filter(Boolean).join(' · ') || '—'}</div>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (b) => (b.category ? <Badge tone="blue">{b.category}</Badge> : '—') },
    { key: 'meta', label: 'Details', render: (b) => <span className="text-xs text-ink-2">{bookMeta(b) || '—'}</span> },
    { key: 'price', label: 'Price', render: (b) => <BookPrice b={b} /> },
    ...(mine
      ? [
          {
            key: 'status',
            label: 'Status',
            render: (b) => (
              <span className="flex flex-wrap items-center gap-1">
                <StatusBadge status={b.status === 'published' ? 'Published' : 'Draft'} />
                {b.featured && <Badge tone="amber">Featured</Badge>}
                {b.badge && <Badge tone="purple">{b.badge}</Badge>}
              </span>
            ),
          },
          { key: 'updated', label: 'Updated', render: (b) => <span className="text-xs text-ink-2">{fmtDate(b.updated_at || b.created_at)}</span> },
        ]
      : []),
    { key: 'actions', label: '', render: actions },
  ]

  return (
    <>
      <PageHeader
        preview={false}
        title="Books"
        subtitle="E-books for your store and for students in their packages."
        actions={<><Button variant="secondary" icon={Tags} onClick={() => setModal({ newCat: true })}>New category</Button><Button icon={Plus} to="/admin/ebooks/new">Add book</Button></>}
      />
      <StatGrid>
        <StatCard icon={BookOpen} label="My books" value={count(allRes)} tone="blue" />
        <StatCard icon={CheckCircle2} label="Published" value={count(pubRes)} tone="green" sub="Visible in the store" />
        <StatCard icon={EyeOff} label="Drafts" value={count(draftRes)} tone="amber" sub="Hidden from students" />
        <StatCard icon={Package} label="Store books" value={count(storeRes)} tone="purple" sub="Ready to add to packages" />
      </StatGrid>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={['My books', 'Store books']} value={src} onChange={(v) => { setSrc(v); setCategory(''); setStatus('') }} />
        <div className="flex items-center gap-2">
          <Segmented options={['Grid', 'List']} value={view} onChange={(v) => { setView(v); localStorage.setItem(BOOK_VIEW_KEY, v) }} />
        </div>
      </div>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="books" />
      <Toolbar>
        <SearchInput placeholder="Search by title or author…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
        {mine && <Select className="sm:w-36" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />}
        <Select className="sm:w-36" value={String(pageSize)} onChange={(e) => setPageSize(Number(e.target.value))} options={BOOK_PAGE_SIZES.map((n) => ({ value: String(n), label: `Show ${n}` }))} />
        {filtered && <Button variant="ghost" onClick={() => { setText(''); setCategory(''); setStatus('') }}>Reset</Button>}
      </Toolbar>
      {shown && <p className="mb-3 text-xs text-ink-2">{plural(total, 'book')}{filtered ? ' match these filters' : ''}{category ? ` in ${category}` : ''}.</p>}
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading books…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={filtered ? 'No books match' : 'No books yet'}
          text={filtered ? 'Try another search or category.' : mine ? 'Upload a PDF or text book for your students.' : 'No store books yet.'}
          action={filtered ? <Button variant="secondary" onClick={() => { setText(''); setCategory(''); setStatus('') }}>Clear filters</Button> : mine && <Button icon={Plus} to="/admin/ebooks/new">Add book</Button>}
        />
      ) : view === 'List' ? (
        <Card padded={false} className={cx(res.loading && 'opacity-60')}>
          <Table columns={columns} rows={rows} pagination={{ page, pageSize, total, onPage: setPage }} />
        </Card>
      ) : (
        <>
          <div className={cx('grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5', res.loading && 'opacity-60')}>
            {rows.map((b) => (
              <div key={b.id} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <button type="button" onClick={() => (mine ? navigate(`/admin/ebooks/${b.id}`) : open(b))} className="relative block bg-page p-3" aria-label={mine ? `Edit ${b.title}` : `Read ${b.title}`}>
                  <BookCover b={b} className="mx-auto w-3/4 shadow-md transition group-hover:shadow-lg" />
                  {b.badge && <span className="absolute top-2 left-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-ink">{b.badge}</span>}
                  {mine && <span className="absolute top-2 right-2"><StatusBadge status={b.status === 'published' ? 'Published' : 'Draft'} /></span>}
                  {b.featured && <span className="absolute bottom-2 left-2 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] font-bold text-white">★ Featured</span>}
                </button>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  {b.category && <span className="truncate text-[11px] font-semibold tracking-wide text-brand uppercase">{b.category}</span>}
                  <div className="line-clamp-2 text-sm leading-snug font-semibold" title={b.title}>{b.title}</div>
                  <div className="truncate text-xs text-ink-2">{b.author ? `by ${b.author}` : 'Author not set'}</div>
                  {bookMeta(b) && <div className="truncate text-xs text-ink-2">{bookMeta(b)}</div>}
                  <div className="mt-auto flex items-center justify-between gap-1 border-t border-line pt-2">
                    <BookPrice b={b} />
                    {actions(b)}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {total > pageSize && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} /></div>}
        </>
      )}
      {modal?.newCat && (
        <NewBookCategoryModal
          names={categories}
          onClose={() => setModal(null)}
          onSaved={(text) => {
            setModal(null)
            setNotice({ tone: 'success', text })
            reloadCategories()
          }}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete book?"
          message={`"${modal.del.title}" will be deleted and removed from any package it is in.`}
          onConfirm={async () => {
            await request(`${BOOKS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Book deleted.' })
            reloadAll()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Documents ================= */
const DOCS = '/api/admin/misc/documents/'

// What the media upload API takes (apibackend app/utils/upload.py).
const FILE_ACCEPT = 'application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png'

/** Uploads a PDF or image (PNG/JPG, up to 5 MB) to the documents library. `onUploaded(id)` runs before `onSaved` (eg. to attach it to a package). */
function UploadDocumentModal({ onClose, onSaved, onUploaded, folderId }) {
  const [title, setTitle] = useState('')
  const [pdf, setPdf] = useState(null)
  const [cover, setCover] = useState(null)
  const [categoryId, setCategoryId] = useState('')
  return (
    <FormModal
      title="Upload document"
      submitLabel="Upload"
      onClose={onClose}
      onSubmit={async () => {
        if (!title.trim()) throw new Error('Enter a document title.')
        if (!pdf) throw new Error('Choose a PDF, image or text file.')
        const body = new FormData()
        body.append('title', title.trim())
        body.append('pdf', pdf)
        if (cover) body.append('cover', cover)
        if (categoryId) body.append('category_id', categoryId)
        if (folderId) body.append('folder_id', folderId)
        const out = await request(`${DOCS}upload`, { method: 'POST', body })
        if (onUploaded) await onUploaded(out?.id)
        onSaved()
      }}
    >
      <Field label="Document title" required><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter document title" autoFocus /></Field>
      <label className="block cursor-pointer">
        <input type="file" accept={FILE_ACCEPT} className="sr-only" onChange={(e) => { const f = e.target.files?.[0] || null; setPdf(f); if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '')); e.target.value = '' }} />
        <DropZone icon={FileText} title={pdf ? pdf.name : 'PDF or image'} hint={pdf ? `${(pdf.size / 1048576).toFixed(1)} MB · click to change` : '.pdf, .jpg or .png · up to 5 MB'} />
      </label>
      <Field label="Cover photo (optional)" hint="JPG or PNG, up to 5 MB"><Input type="file" accept="image/png,image/jpeg" className="pt-2" onChange={(e) => setCover(e.target.files?.[0] || null)} /></Field>
      <Field label="Category"><CategorySelect type="documents" value={categoryId} onChange={setCategoryId} noneLabel="— No category —" /></Field>
    </FormModal>
  )
}

export function DocumentsPage() {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim().toLowerCase())
  const [folder, setFolder] = useState(null) // folder open now (null = top level)
  const [page, setPage] = usePage(`${q}|${folder}`)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi(DOCS)
  const fres = useApi(`${DOCS}folders/`)
  const folders = fres.stale?.results || []
  const byId = new Map(folders.map((f) => [f._id, f]))
  const current = folder && byId.get(folder) ? folder : null
  const trail = []
  for (let f = current && byId.get(current); f; f = f.parent_id && byId.get(f.parent_id)) trail.unshift(f)
  const docs = withIds(res.stale?.results)
  const folderOf = (d) => (d.folder_id && byId.has(d.folder_id) ? d.folder_id : null)
  const subFolders = folders.filter((f) => (f.parent_id || null) === current && (!q || f.name.toLowerCase().includes(q)))
  const here = docs.filter((d) => folderOf(d) === current && (!q || (d.title || '').toLowerCase().includes(q)))
  const rows = here.slice((page - 1) * 20, page * 20)
  const inside = (fid) => {
    const ids = new Set([fid])
    let grew = true
    while (grew) {
      grew = false
      folders.forEach((f) => { if (ids.has(f.parent_id) && !ids.has(f._id)) { ids.add(f._id); grew = true } })
    }
    return docs.filter((d) => ids.has(d.folder_id)).length
  }
  const reload = () => { res.reload(); fres.reload() }

  async function toggle(d) {
    try {
      await request(`${DOCS.replace(/\/$/, '')}/${d.id}/status`, { method: 'PUT', body: { status: d.status === 'inactive' ? 'active' : 'inactive' } })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title="Documents"
        subtitle="Create a folder, then add PDF, image and text files inside it."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" icon={FolderPlus} onClick={() => setModal({ folderForm: { parent_id: current } })}>New folder</Button>
            {current && <Button icon={Upload} onClick={() => setModal('upload')}>Upload file</Button>}
          </div>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="documents" />
      <Toolbar>
        <SearchInput placeholder="Search in this folder…" value={text} onChange={(e) => setText(e.target.value)} />
      </Toolbar>
      <nav className="mb-3 flex flex-wrap items-center gap-1 text-sm" aria-label="Folder path">
        <button type="button" onClick={() => setFolder(null)} className={cx('font-semibold', current ? 'text-ink-2 hover:text-brand' : 'text-ink')}>All folders</button>
        {trail.map((f, i) => (
          <span key={f._id} className="inline-flex items-center gap-1">
            <ChevronRight className="size-3.5 text-ink-2" />
            <button type="button" onClick={() => setFolder(f._id)} className={cx('font-semibold', i === trail.length - 1 ? 'text-ink' : 'text-ink-2 hover:text-brand')}>{f.name}</button>
          </span>
        ))}
      </nav>

      {subFolders.length > 0 && (
        <Card padded={false} className="mb-4">
          <ul className="divide-y divide-line">
            {subFolders.map((f) => (
              <li key={f._id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-page/60 sm:px-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600"><FolderOpen className="size-[18px]" /></span>
                <button type="button" onClick={() => setFolder(f._id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold hover:text-brand">{f.name}</span>
                  <span className="block truncate text-xs text-ink-2">{plural(folders.filter((c) => c.parent_id === f._id).length, 'folder')} · {plural(inside(f._id), 'file')}</span>
                </button>
                <IconButton icon={Pencil} label="Rename folder" tone="brand" onClick={() => setModal({ folderForm: { ...f, rename: true } })} />
                <IconButton icon={Trash2} label="Delete folder" tone="danger" onClick={() => setModal({ delFolder: { f, n: inside(f._id) } })} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!subFolders.length && !here.length && !(res.loading && !res.stale) ? (
        <Card>
          <div className="grid place-items-center gap-2 px-6 py-12 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><FolderOpen className="size-7" /></span>
            <b>{q ? 'Nothing matches.' : current ? 'This folder is empty' : 'No folders yet'}</b>
            {!q && <p className="max-w-sm text-sm text-ink-2">{current ? 'Upload files here, or create a folder inside it.' : 'Create a folder first, then upload files inside it. Folders can hold other folders.'}</p>}
          </div>
        </Card>
      ) : (
        here.length > 0 && (
          <Table
            loading={res.loading && !res.stale}
            rows={rows}
            pagination={{ page, pageSize: 20, total: here.length, onPage: setPage }}
            columns={[
              {
                key: 'title',
                label: 'Title',
                render: (r) => (
                  <div className="flex items-center gap-3">
                    {r.cover_image ? <img src={r.cover_image} alt="" className="size-9 rounded-lg object-cover" /> : <div className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-600">{r.type === 'image' ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}</div>}
                    <span className="font-semibold">{r.title}</span>
                    {!current && <Badge>Not in a folder</Badge>}
                  </div>
                ),
              },
              { key: 'type', label: 'Type', render: (r) => (r.type === 'image' ? 'Image' : r.type === 'txt' ? 'Text' : 'PDF') },
              { key: 'date', label: 'Added', render: (r) => fmtDate(r.created_at) },
              { key: 'status', label: 'Status', render: (r) => <button type="button" onClick={() => toggle(r)} title="Click to switch"><StatusBadge status={r.status === 'inactive' ? 'Inactive' : 'Active'} /></button> },
              {
                key: 'a',
                label: 'Action',
                align: 'right',
                render: (r) => (
                  <div className="flex justify-end">
                    <a href={r.file_url} target="_blank" rel="noreferrer" aria-label="Open" title="Open" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Eye className="size-4" /></a>
                    <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} />
                  </div>
                ),
              },
            ]}
          />
        )
      )}

      {modal === 'upload' && <UploadDocumentModal folderId={current} onClose={() => setModal(null)} onSaved={() => { setModal(null); setNotice({ tone: 'success', text: 'File uploaded.' }); reload() }} />}
      {modal?.folderForm && (
        <FolderFormModal
          folder={modal.folderForm}
          onClose={() => setModal(null)}
          onSubmit={async (name) => {
            const f = modal.folderForm
            if (!name) throw new Error('Enter a folder name.')
            if (f.rename) await request(`${DOCS}folders/${f._id}`, { method: 'PUT', body: { name } })
            else await request(`${DOCS}folders/`, { method: 'POST', body: { name, parent_id: f.parent_id || null } })
            setModal(null)
            setNotice({ tone: 'success', text: f.rename ? 'Folder renamed.' : 'Folder created.' })
            reload()
          }}
        />
      )}
      {modal?.delFolder && (
        <ConfirmModal
          title="Delete folder?"
          message={`"${modal.delFolder.f.name}" and every folder inside it will be deleted${modal.delFolder.n ? `, along with its ${plural(modal.delFolder.n, 'file')} (they are also removed from any package)` : ''}.`}
          confirmLabel="Delete"
          onConfirm={async () => {
            await request(`${DOCS}folders/${modal.delFolder.f._id}`, { method: 'DELETE' })
            if (folder === modal.delFolder.f._id) setFolder(null)
            setModal(null)
            setNotice({ tone: 'success', text: 'Folder deleted.' })
            reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete document?"
          message={`"${modal.del.title}" will be deleted and removed from any package it is in.`}
          onConfirm={async () => {
            await request(`${DOCS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Document deleted.' })
            reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Categories & subjects ================= */
/*
 * Categories page tabs: one per area that groups its items by category.
 *   kind 'managed'  rows of the `category` collection (category_type = id): add / edit / on-off / delete here
 *   kind 'freeText' a free-text field on each item; the list is read from the area's /categories endpoint
 */
const CATEGORY_TABS = [
  { id: 'packages', label: 'Packages', kind: 'managed', singular: 'category', page: '/admin/packages' },
  { id: 'documents', label: 'Documents', kind: 'managed', singular: 'category', page: '/admin/documents' },
  { id: 'ebooks', label: 'Books', kind: 'managed', singular: 'category', page: '/admin/ebooks', usedApi: '/api/admin/ebooks/categories', item: 'book' },
  { id: 'videos', label: 'Videos', kind: 'freeText', api: '/api/admin/videos/categories', page: '/admin/videos', item: 'video' },
  { id: 'blog', label: 'Blog', kind: 'freeText', api: '/api/admin/blog/categories', page: '/admin/blog', item: 'blog post' },
  { id: 'news', label: 'News', kind: 'managed', singular: 'news item' },
]

/** Names already used on items (books) that aren't in the managed list yet, with a one-click "Add to list". */
function UsedNotListed({ tab, listed, onAdd }) {
  const used = useApi(tab.usedApi).stale?.categories ?? []
  const have = new Set(listed.map((r) => String(r.title || '').trim().toLowerCase()))
  const extra = used.filter((n) => n && !have.has(n.toLowerCase()))
  if (!extra.length) return null
  return (
    <div className="mt-6">
      <div className="mb-2 text-xs font-bold tracking-wide text-ink-2 uppercase">Used on {tab.item}s, not in the list</div>
      <div className="grid gap-2 xl:grid-cols-2">
        {extra.map((n) => (
          <div key={n} className="flex items-center gap-2.5 rounded-xl border border-dashed border-line px-3 py-2 text-sm">
            <FolderOpen className="size-4 shrink-0 text-ink-2" />
            <span className="min-w-0 flex-1 truncate">{n}</span>
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => onAdd(n).catch(() => {})}>Add to list</Button>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Categories typed on each book / video / post: listed here, changed on the item itself. */
function FreeTextCategories({ tab }) {
  const res = useApi(tab.api)
  const names = res.stale?.categories ?? []
  return (
    <PanelShell bare title={`${tab.label} categories`} sub={res.stale ? plural(names.length, 'category') : null} action={<Button size="sm" variant="secondary" to={tab.page}>Open {tab.label}</Button>}>
      <p className="mb-4 text-sm text-ink-2">These come from the category typed on each {tab.item}. To add or rename one, edit a {tab.item} on the {tab.label} page.</p>
      <LoadError res={res} what={`${tab.label.toLowerCase()} categories`} />
      {!res.stale ? (
        <p className="py-6 text-center text-sm text-ink-2">Loading…</p>
      ) : names.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-2">No categories yet.</p>
      ) : (
        <div className="grid gap-2 xl:grid-cols-2">
          {names.map((n) => (
            <div key={n} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm font-semibold"><FolderOpen className="size-4 shrink-0 text-brand" /><span className="truncate">{n}</span></div>
          ))}
        </div>
      )}
    </PanelShell>
  )
}
/*
 * Topics (/misc/topics) tag questions; instructions (/misc/instructions) are shown before a test starts.
 * Their PUT routes take the row id as a `rowId` query parameter, and the body model requires
 * `created_by` (which the backend writes as sent), so it is sent as the signed-in institute's id.
 */
/** Card, or (bare) the right-hand content area of the Categories page: header row + scrolling body. */
function PanelShell({ bare, title, sub, action, children }) {
  if (!bare) return <Card title={title} actions={action}>{children}</Card>
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          {sub && <div className="text-xs text-ink-2">{sub}</div>}
        </div>
        {action}
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>
    </div>
  )
}

function MiscListPanel({ kind, bare = false }) {
  const user = useSession()
  const isTopic = kind === 'topics'
  const base = `/api/admin/misc/${kind}/`
  const res = useApi(base)
  const rows = (Array.isArray(res.stale) ? res.stale : []).map((r) => ({ ...r, id: idOf(r._id ?? r.id) }))
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const [q, setQ] = useState('')
  const title = (r) => (isTopic ? r.topic : r.title) || 'Untitled'
  const shownRows = rows
    .filter((r) => !q.trim() || title(r).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => title(a).localeCompare(title(b)))
  return (
    <PanelShell
      bare={bare}
      title={isTopic ? 'Topics' : 'Test instructions'}
      sub={res.stale ? plural(rows.length, isTopic ? 'topic' : 'instruction set') : null}
      action={<Button size="sm" icon={Plus} onClick={() => setModal({ edit: null })}>{isTopic ? 'Add topic' : 'Add instructions'}</Button>}
    >
      <p className="mb-4 text-sm text-ink-2">{isTopic ? 'Tag questions with a topic to filter the question bank and the "Attach questions" picker by it.' : 'Instructions students read before a test starts. Pick one in a test\'s settings.'}</p>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what={kind} />
      {rows.length > 0 && (
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput placeholder={isTopic ? 'Search topics' : 'Search instructions'} value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="text-xs text-ink-2">{q.trim() ? `${shownRows.length} of ${rows.length}` : plural(rows.length, isTopic ? 'topic' : 'instruction set')}</span>
        </div>
      )}
      {!res.stale ? (
        <p className="py-6 text-center text-sm text-ink-2">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-2">Nothing here yet.</p>
      ) : shownRows.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-2">No match for "{q.trim()}".</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shownRows.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{title(r)}</div>
                {!isTopic && r.code && <div className="line-clamp-2 text-xs text-ink-2">{r.code.replace(/<[^>]*>/g, ' ')}</div>}
              </div>
              <div className="flex shrink-0"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ edit: r })} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} /></div>
            </div>
          ))}
        </div>
      )}
      {modal && 'edit' in modal && (
        <MiscItemModal
          isTopic={isTopic}
          row={modal.edit}
          onClose={() => setModal(null)}
          onSubmit={async (v) => {
            if (modal.edit) {
              await request(`${base}${modal.edit.id}`, { method: 'PUT', query: { rowId: modal.edit.id }, body: { ...v, created_by: user?.id || '' } })
            } else if (isTopic) {
              await request(base, { method: 'POST', body: { ...v, created_by: user?.id || '' } })
            } else {
              await request(base, { method: 'POST', body: v })
            }
            setModal(null)
            setNotice({ tone: 'success', text: 'Saved.' })
            res.reload()
          }}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete?"
          message={`"${title(modal.del)}" will be deleted.${isTopic ? ' Questions tagged with it lose the tag.' : ' Tests using it stop showing these instructions.'}`}
          onConfirm={async () => {
            await request(`${base}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </PanelShell>
  )
}

function MiscItemModal({ isTopic, row, onClose, onSubmit }) {
  const [v, setV] = useState(() => (isTopic ? { topic: row?.topic || '' } : { title: row?.title || '', code: row?.code || '' }))
  return (
    <FormModal
      title={`${row ? 'Edit' : 'Add'} ${isTopic ? 'topic' : 'instructions'}`}
      size={isTopic ? 'sm' : 'lg'}
      onClose={onClose}
      onSubmit={async () => {
        if (!(isTopic ? v.topic : v.title).trim()) throw new Error('Enter a name.')
        await onSubmit(isTopic ? { topic: v.topic.trim() } : { title: v.title.trim(), code: v.code })
      }}
    >
      {isTopic ? (
        <Field label="Topic" required><Input value={v.topic} onChange={(e) => setV({ topic: e.target.value })} autoFocus placeholder="e.g. Kinematics" /></Field>
      ) : (
        <>
          <Field label="Title" required><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} autoFocus placeholder="e.g. JEE Main instructions" /></Field>
          <Field label="Instructions"><RichText resetKey={row?.id || 'new'} value={v.code} onChange={(html) => setV((p) => ({ ...p, code: html }))} minRows={8} placeholder="1. The test has 90 questions…" /></Field>
        </>
      )}
    </FormModal>
  )
}

const sortRows = (rows, sort) =>
  [...rows].sort((a, b) =>
    sort === 'az' ? String(a.title || '').localeCompare(String(b.title || '')) : sort === 'za' ? String(b.title || '').localeCompare(String(a.title || '')) : sort === 'old' ? String(a.id).localeCompare(String(b.id)) : String(b.id).localeCompare(String(a.id)),
  )

/** Add-in-place input row. */
function AddRow({ placeholder, onAdd }) {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    if (!v.trim()) return
    setBusy(true)
    try {
      await onAdd(v.trim())
      setV('')
    } catch {
      /* the page shows the error; keep the text so it can be fixed and retried */
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go() }}>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
      <Button icon={Plus} type="submit" disabled={busy || !v.trim()}>Add</Button>
    </form>
  )
}

/** Edit popup for one category row: name and on/off. */
function CategoryEditModal({ row, what, siblings, onClose, onSaved }) {
  const [title, setTitle] = useState(row.title || '')
  const [status, setStatus] = useState(truthyStatus(row.status) ? '1' : '0')
  return (
    <FormModal
      title={`Edit ${what}`}
      size="sm"
      onClose={onClose}
      onSubmit={async () => {
        const name = title.trim()
        if (!name) throw new Error('Enter a name.')
        if (siblings.some((r) => r.id !== row.id && String(r.title || '').trim().toLowerCase() === name.toLowerCase())) throw new Error(`"${name}" already exists.`)
        const body = {}
        if (name !== row.title) body.title = name
        if (status !== (truthyStatus(row.status) ? '1' : '0')) body.status = status
        if (Object.keys(body).length) await request(`${CAT}/${row.id}`, { method: 'PUT', body })
        onSaved()
      }}
    >
      <Field label="Name" required><Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></Field>
      <Field label="Status" hint="Off hides it from pick lists without deleting it.">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Off' }]} />
      </Field>
    </FormModal>
  )
}

/** One category row: click the name (or Edit) to rename; quick on/off; delete. */
function CategoryItem({ row, what = 'category', siblings = [], onChanged, onError, onDelete, icon: Icon = FolderOpen, extra }) {
  const [editing, setEditing] = useState(false)
  const active = truthyStatus(row.status)
  const put = async (body) => {
    try {
      await request(`${CAT}/${row.id}`, { method: 'PUT', body })
      onChanged()
    } catch (err) {
      onError(err.message)
    }
  }
  return (
    <div className={cx('flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2', !active && 'bg-page/60')}>
      <button type="button" onClick={() => setEditing(true)} title="Edit name" className="flex min-w-0 items-center gap-2.5 text-left text-sm font-semibold hover:text-brand">
        <Icon className="size-4 shrink-0 text-brand" />
        <span className={cx('truncate', !active && 'text-ink-2')}>{row.title}</span>
        {!active && <Badge>Off</Badge>}
      </button>
      <div className="flex shrink-0 items-center gap-0.5">
        {extra}
        <button type="button" onClick={() => put({ status: active ? '0' : '1' })} className="rounded-md px-1.5 text-xs font-semibold text-ink-2 hover:text-brand">{active ? 'Turn off' : 'Turn on'}</button>
        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>
        <IconButton icon={Trash2} label="Delete" tone="danger" onClick={onDelete} />
      </div>
      {editing && (
        <CategoryEditModal
          row={row}
          what={what}
          siblings={siblings}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); onChanged() }}
        />
      )}
    </div>
  )
}

export function CategoriesPage() {
  const res = useApi(`${CAT}/`)
  const all = withIds(res.stale?.results)
  const [tab, setTab] = useState('packages')
  const sort = 'az'
  const [notice, setNotice] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const ofType = (t) => all.filter((r) => r.category_type === t)
  const current = CATEGORY_TABS.find((t) => t.id === tab)
  const fail = (text) => setNotice({ tone: 'error', text })
  const add = async (title, category_type, extra = {}) => {
    const same = (r) => r.category_type === category_type && String(r.title || '').trim().toLowerCase() === title.toLowerCase() && (category_type !== 'subjects' || idOf(r.course_id) === (extra.course_id || ''))
    if (all.some(same)) {
      fail(`"${title}" already exists.`)
      throw new Error('duplicate')
    }
    try {
      await request(CAT, { method: 'POST', body: { title, category_type, status: '1', ...extra } })
      setNotice(null)
      res.reload()
    } catch (err) {
      fail(err.message)
      throw err
    }
  }
  const del = (row, what) => setConfirm({ row, what })

  return (
    <>
      <PageHeader preview={false} title="Categories" subtitle="Category names used to group packages, documents, books, videos and blog posts." />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="categories" />
      <Card padded={false}>
        <div className="grid divide-y divide-line lg:grid-cols-[240px_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
          {/* vertical tabs */}
          <div className="flex min-w-0 flex-col">
            <div className="border-b border-line px-3 py-2.5 text-xs font-bold tracking-wide text-ink-2 uppercase">Category types</div>
            <div className="p-1.5" role="tablist" aria-orientation="vertical" aria-label="Category types">
              {[...CATEGORY_TABS, { id: 'instructions', label: 'Test instructions', other: true }].map((t) => {
                const on = t.id === tab
                return (
                  <div key={t.id}>
                    {t.other && <div className="mx-2 mt-2 mb-1 border-t border-line pt-2 text-[11px] font-bold tracking-wide text-ink-2 uppercase">Other</div>}
                    <button
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setTab(t.id)}
                      className={cx('flex w-full items-center gap-2 rounded-lg border-l-[3px] px-2.5 py-2 text-left text-sm transition', on ? 'border-brand bg-brand-soft font-semibold text-brand' : 'border-transparent text-ink hover:bg-page')}
                    >
                      <span className="min-w-0 flex-1 truncate">{t.label}</span>
                      {t.kind === 'managed' && <span className={cx('text-[11px] tabular-nums', on ? 'text-brand' : 'text-ink-2')}>{ofType(t.id).length}</span>}
                      {on && <ChevronRight className="size-3.5 shrink-0" />}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

          {/* content */}
          {tab === 'instructions' ? (
            <MiscListPanel key={tab} kind={tab} bare />
          ) : current.kind === 'freeText' ? (
            <FreeTextCategories key={tab} tab={current} />
          ) : (
            <PanelShell
              bare
              title={current.id === 'news' ? 'News' : `${current.label} categories`}
              sub={plural(ofType(tab).length, current.singular)}
              action={current.page && <Button size="sm" variant="secondary" to={current.page}>Open {current.label}</Button>}
            >
              <div className="mb-4 max-w-md"><AddRow key={tab} placeholder={`Add a ${current.singular}…`} onAdd={(t) => add(t, tab)} /></div>
              {!res.stale ? (
                <p className="py-6 text-center text-sm text-ink-2">Loading…</p>
              ) : ofType(tab).length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-2">No {current.singular === 'category' ? 'categories' : 'news'} yet.</p>
              ) : (
                <div className="grid gap-2 xl:grid-cols-2">{sortRows(ofType(tab), sort).map((r) => <CategoryItem key={r.id} row={r} what={current.singular} siblings={ofType(tab)} onChanged={res.reload} onError={fail} onDelete={() => del(r, current.singular)} />)}</div>
              )}
              {current.usedApi && res.stale && <UsedNotListed key={tab} tab={current} listed={ofType(tab)} onAdd={(t) => add(t, tab)} />}
            </PanelShell>
          )}
        </div>
      </Card>
      {confirm && (
        <ConfirmModal
          title={`Delete ${confirm.what}?`}
          message={`"${confirm.row.title}" will be deleted. Tests, questions and files that use it keep working but lose the label. To hide it from pick lists without deleting, turn it off instead.`}
          onConfirm={async () => {
            await request(`${CAT}/${confirm.row.id}`, { method: 'DELETE' })
            setConfirm(null)
            res.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}
