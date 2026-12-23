// Videos: upload a lecture (or paste a YouTube / Vimeo link) for students.
// Backend: videoController.py (/api/admin/videos).
import { Eye, Pencil, Play, Plus, Trash2, Video } from 'lucide-react'
import { useState } from 'react'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, FileField, FormModal, LoadError, PageNotice } from '../components/dialogs'
import { Button, Card, EmptyState, Field, IconButton, Input, PageHeader, Pagination, SearchInput, Select, StatusBadge, Textarea, Toolbar, cx } from '../components/ui'
import { idOf, withIds } from '../lib/format'
import { useDebounced, usePage } from '../lib/hooks'

const VIDEOS = '/api/admin/videos/'
const GRADIENTS = ['from-blue-500 to-indigo-600', 'from-emerald-500 to-teal-600', 'from-purple-500 to-fuchsia-600', 'from-amber-500 to-orange-600', 'from-rose-500 to-pink-600']
const gradientFor = (id) => GRADIENTS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADIENTS.length]
const isFile = (url) => /^\/(assets|static)\//.test(url || '') || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url || '')

/** Turns a YouTube / Vimeo watch link into its embeddable URL; anything else is returned as is. */
function embedUrl(url) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  return vm ? `https://player.vimeo.com/video/${vm[1]}` : url
}

function VideoFormModal({ video, categories, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    title: video?.title ?? '',
    description: video?.description ?? '',
    category: video?.category ?? '',
    status: video?.status === 'published' ? 'published' : 'draft',
    video_url: video?.video_url ?? '',
    thumbnail: video?.thumbnail ?? '',
    duration: video?.duration ?? '',
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title={video ? 'Edit video' : 'Add video'}
      size="lg"
      onClose={onClose}
      onSubmit={async () => {
        if (!f.title.trim()) throw new Error('Enter a title.')
        if (!f.video_url.trim()) throw new Error('Upload a video or paste a video link.')
        const body = { ...f, title: f.title.trim(), video_url: f.video_url.trim(), category: f.category.trim() || 'Other' }
        if (video) await request(`${VIDEOS}${idOf(video._id)}`, { method: 'PUT', body })
        else await request(VIDEOS, { method: 'POST', body })
        onSaved(video ? 'Video saved.' : 'Video added.')
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Video file" required hint=".mp4, .webm or .mov, up to 500 MB" className="sm:col-span-2">
          <FileField endpoint={`${VIDEOS}upload`} accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" image={false} value={isFile(f.video_url) ? f.video_url : ''} onChange={(url) => setF((p) => ({ ...p, video_url: url }))} label="Upload video" />
        </Field>
        <Field label="…or video link" hint="YouTube, Vimeo or a direct .mp4 link" className="sm:col-span-2">
          <Input value={isFile(f.video_url) && f.video_url.startsWith('/') ? '' : f.video_url} onChange={set('video_url')} placeholder="https://www.youtube.com/watch?v=…" />
        </Field>
        <Field label="Thumbnail" hint="JPG or PNG, 16:9"><FileField endpoint={`${VIDEOS}upload`} value={f.thumbnail} onChange={(url) => setF((p) => ({ ...p, thumbnail: url }))} /></Field>
        <Field label="Title" required><Input value={f.title} onChange={set('title')} /></Field>
        <Field label="Category">
          <Input list="video-categories" value={f.category} onChange={set('category')} placeholder="e.g. Physics" />
          <datalist id="video-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Duration" hint="e.g. 45:10"><Input value={f.duration} onChange={set('duration')} placeholder="mm:ss" /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set('description')} placeholder="What this lecture covers" /></Field>
      </div>
    </FormModal>
  )
}

function PlayerModal({ video, onClose }) {
  const url = video.video_url
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-black shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {isFile(url) ? (
          <video src={url} poster={video.thumbnail || undefined} controls autoPlay className="aspect-video w-full bg-black" />
        ) : (
          <iframe src={embedUrl(url)} title={video.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="aspect-video w-full" />
        )}
        <div className="flex items-center justify-between gap-3 bg-white px-4 py-3">
          <div className="truncate text-sm font-semibold">{video.title}</div>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  )
}

export function VideosPage() {
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(JSON.stringify([search, category, status]))
  const [modal, setModal] = useState(null) // {edit: video|null} | {del: video} | {play: video}
  const [notice, setNotice] = useState(null)
  const categories = useApi(`${VIDEOS}categories`).stale?.categories ?? []
  const res = useApi(VIDEOS, { page, limit: 20, search, category, status })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  const add = <Button icon={Plus} onClick={() => setModal({ edit: null })}>Add video</Button>

  return (
    <>
      <PageHeader preview={false} title="Videos" subtitle="Video lectures students can watch in the app." actions={add} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="videos" />
      <Toolbar>
        <SearchInput placeholder="Search by title…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
        <Select className="sm:w-36" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />
      </Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading videos…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Video} title="No videos found" text="Upload a lecture or add a YouTube / Vimeo link for your students." action={add} />
      ) : (
        <>
          <div className={cx('grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4', res.loading && 'opacity-60')}>
            {rows.map((v) => (
              <div key={v.id} className="group">
                <div className={cx('relative grid aspect-video place-items-center overflow-hidden rounded-xl shadow-md', !v.thumbnail && `bg-linear-135 ${gradientFor(v.id)}`)}>
                  {v.thumbnail && <img src={v.thumbnail} alt="" className="absolute inset-0 size-full object-cover" />}
                  <button type="button" aria-label={`Play ${v.title}`} onClick={() => setModal({ play: v })} className="relative grid size-12 place-items-center rounded-full bg-white/90 text-brand shadow transition group-hover:scale-110"><Play className="size-5 fill-current" /></button>
                  {v.duration && <span className="absolute right-2 bottom-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">{v.duration}</span>}
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <span className="rounded-lg bg-white/90"><IconButton icon={Eye} label="Watch" onClick={() => setModal({ play: v })} /></span>
                    <span className="rounded-lg bg-white/90"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => request(`${VIDEOS}${v.id}`).then((r) => setModal({ edit: r.results || v }), (err) => setNotice({ tone: 'error', text: err.message }))} /></span>
                    <span className="rounded-lg bg-white/90"><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: v })} /></span>
                  </div>
                </div>
                <div className="mt-2 truncate text-sm font-semibold">{v.title}</div>
                <div className="flex items-center justify-between gap-2 text-xs text-ink-2"><span className="truncate">{v.category}</span><StatusBadge status={v.status === 'published' ? 'Published' : 'Draft'} /></div>
              </div>
            ))}
          </div>
          {(shown?.total ?? 0) > 20 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={20} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
      {modal && 'edit' in modal && (
        <VideoFormModal video={modal.edit} categories={categories} onClose={() => setModal(null)} onSaved={(t) => { setModal(null); setNotice({ tone: 'success', text: t }); res.reload() }} />
      )}
      {modal?.play && <PlayerModal video={modal.play} onClose={() => setModal(null)} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete video?"
          message={`"${modal.del.title}" will be permanently deleted.`}
          onConfirm={async () => {
            await request(`${VIDEOS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Video deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}
