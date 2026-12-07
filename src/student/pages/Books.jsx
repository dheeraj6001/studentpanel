import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { getBooks, streamBook } from '../api'
import Icon from '../../components/Icon'
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174'
let pdfjs
function loadPdfJs() {
  if (!pdfjs) {
    pdfjs = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = `${PDFJS}/pdf.min.js`
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`
        resolve(window.pdfjsLib)
      }
      s.onerror = () => {
        pdfjs = null
        reject(new Error('Could not load the PDF reader'))
      }
      document.head.appendChild(s)
    })
  }
  return pdfjs
}

const pageKey = (id) => `bk-page-${id}`
function savedPage(id) {
  try {
    return parseInt(localStorage.getItem(pageKey(id)), 10) || 1
  } catch {
    return 1
  }
}

// Full-screen reader: PDFs render page by page onto a canvas (no download
// link), text books show as plain text. Remembers the last page per book.
function Reader({ book, onClose }) {
  const stage = useRef(null)
  const [pdf, setPdf] = useState(null)
  const [text, setText] = useState(null)
  const [page, setPage] = useState(1)
  const [scale, setScale] = useState(null)
  const [pageInput, setPageInput] = useState('1')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let doc
    ;(async () => {
      try {
        const res = await streamBook(book._id)
        if (book.file_type !== 'pdf') {
          const t = await res.text()
          if (!cancelled) setText(t)
          return
        }
        const lib = await loadPdfJs()
        const data = new Uint8Array(await res.arrayBuffer())
        doc = await lib.getDocument({ data }).promise
        if (cancelled) return doc.destroy()
        setPdf(doc)
        setPage(Math.min(Math.max(1, savedPage(book._id)), doc.numPages))
      } catch (err) {
        if (!cancelled) setError(err.status === 404 ? "This book isn't available any more." : err.message || "Couldn't open this book.")
      }
    })()
    return () => {
      cancelled = true
      doc?.destroy()
    }
  }, [book])

  useEffect(() => {
    if (!pdf || !stage.current) return
    let cancelled = false
    ;(async () => {
      const p = await pdf.getPage(page)
      const base = p.getViewport({ scale: 1 })
      const s = scale ?? Math.min(2.2, Math.max(0.5, (stage.current.clientWidth - 32) / base.width))
      if (scale == null) setScale(s)
      const dpr = window.devicePixelRatio || 1
      const vp = p.getViewport({ scale: s * dpr })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(vp.width)
      canvas.height = Math.floor(vp.height)
      canvas.style.width = `${Math.floor(vp.width / dpr)}px`
      canvas.className = 'bg-white shadow-2xl select-none'
      canvas.oncontextmenu = () => false
      await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise
      if (cancelled || !stage.current) return
      stage.current.replaceChildren(canvas)
      stage.current.scrollTop = 0
    })()
    setPageInput(String(page))
    try {
      localStorage.setItem(pageKey(book._id), String(page))
    } catch {
      // ignore
    }
    return () => {
      cancelled = true
    }
  }, [pdf, page, scale, book._id])

  const go = useCallback((n) => pdf && n >= 1 && n <= pdf.numPages && setPage(n), [pdf])

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [go, page, onClose])

  const bar = 'grid size-9 place-items-center rounded-lg text-white/90 hover:bg-white/10 disabled:opacity-30'
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-700" role="dialog" aria-modal="true" aria-label={book.title}>
      <div className="flex flex-wrap items-center gap-2 bg-slate-900 px-3 py-2 text-white">
        <button className={bar} onClick={onClose} aria-label="Close reader" title="Close (Esc)" autoFocus>
          <Icon name="close" />
        </button>
        <span className="min-w-32 flex-1 truncate font-semibold">{book.title || 'Book'}</span>
        {pdf && (
          <>
            <span className="flex items-center gap-1.5 text-sm">
              <button className={bar} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page"><Icon name="chevronLeft" /></button>
              <input
                className="w-14 rounded-md border border-slate-600 bg-slate-700 px-1 py-1 text-center"
                type="number"
                min="1"
                max={pdf.numPages}
                value={pageInput}
                aria-label="Page"
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const n = parseInt(pageInput, 10)
                  if (n >= 1 && n <= pdf.numPages) setPage(n)
                  else setPageInput(String(page))
                }}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <span>/ {pdf.numPages}</span>
              <button className={bar} disabled={page >= pdf.numPages} onClick={() => go(page + 1)} aria-label="Next page"><Icon name="chevronRight" /></button>
            </span>
            <span className="flex">
              <button className={bar} onClick={() => setScale((s) => Math.max(0.4, s / 1.2))} aria-label="Zoom out"><Icon name="minus" /></button>
              <button className={bar} onClick={() => setScale(null)} aria-label="Fit to width"><Icon name="expand" className="size-4" /></button>
              <button className={bar} onClick={() => setScale((s) => Math.min(4, s * 1.2))} aria-label="Zoom in"><Icon name="plus" /></button>
            </span>
          </>
        )}
      </div>
      <div ref={stage} className="flex flex-1 items-start justify-center overflow-auto px-3 py-5">
        {error ? (
          <p className="m-auto text-center text-slate-200">{error}</p>
        ) : text != null ? (
          <article className="w-full max-w-3xl rounded-md bg-white px-6 py-10 font-serif text-lg leading-relaxed whitespace-pre-wrap text-slate-800 shadow-2xl sm:px-14">{text}</article>
        ) : (
          !pdf && <p className="m-auto text-slate-200">Opening book…</p>
        )}
      </div>
    </div>
  )
}

export default function Books() {
  const { data, error, loading, reload } = useApi(() => getBooks().then((r) => r.results || []))
  const [search, setSearch] = useState('')
  const [pkg, setPkg] = useState('')
  const [open, setOpen] = useState(null)
  const close = useCallback(() => setOpen(null), [])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const pkgs = [...new Set(data.flatMap((b) => b.packages || []))].sort()
  const q = search.trim().toLowerCase()
  const books = data.filter(
    (b) => (!q || `${b.title || ''} ${b.author || ''} ${b.category || ''}`.toLowerCase().includes(q)) && (!pkg || (b.packages || []).includes(pkg)),
  )

  return (
    <>
      <PageHeader title="Books" subtitle={data.length ? `${books.length} of ${data.length} book${data.length === 1 ? '' : 's'}` : 'Books included in your packages'}>
        {data.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative sm:w-64">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-slate-400" />
              <input type="search" className="input pl-10" placeholder="Search books" aria-label="Search books" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {pkgs.length > 1 && (
              <select className="select" value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Filter by package">
                <option value="">All packages</option>
                {pkgs.map((p) => <option key={p}>{p}</option>)}
              </select>
            )}
          </div>
        )}
      </PageHeader>

      {books.length === 0 ? (
        <Empty icon="book" action={!data.length && <Link className="btn mt-1" to="/student/packages">Browse packages</Link>}>
          {data.length ? 'No books match your search.' : 'No books yet. Books come with the packages you join.'}
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {books.map((b) => (
            <button key={b._id} className="card flex flex-col overflow-hidden p-0 text-left transition hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none" onClick={() => setOpen(b)} aria-label={`Read ${b.title}`}>
              <div className="grid aspect-[3/4] place-items-center bg-gradient-to-br from-violet-100 to-indigo-100 dark:from-violet-500/10 dark:to-indigo-500/10">
                {b.cover_image ? <img className="size-full object-cover" src={b.cover_image} alt="" loading="lazy" /> : <Icon name="book" className="size-12 text-violet-500" />}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <p className="line-clamp-2 min-h-[2.5em] text-sm font-semibold text-slate-900 dark:text-white">{b.title || 'Untitled book'}</p>
                <p className="truncate text-xs text-slate-500">{b.author || b.category || ''}</p>
                {b.packages?.length > 0 && (
                  <p className="mt-auto truncate pt-1 text-[11px] text-slate-400" title={b.packages.join(', ')}>
                    {b.packages[0]}
                    {b.packages.length > 1 ? ` +${b.packages.length - 1}` : ''}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {open && <Reader book={open} onClose={close} />}
    </>
  )
}
