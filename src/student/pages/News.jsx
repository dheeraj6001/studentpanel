import { useState } from 'react'
import { useApi } from '../../api/useApi'
import { getNews, getNewsCategories, getNewsPost } from '../api'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import RichHtml from '../../components/RichHtml'
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'

const PAGE_SIZE = 9
const day = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')

export default function News() {
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState('')
  const [post, setPost] = useState(null)
  const [postError, setPostError] = useState('')
  const cats = useApi(() => getNewsCategories().then((r) => r.categories || []).catch(() => []))
  const { data, error, loading, reload } = useApi(() => getNews({ page, limit: PAGE_SIZE, category }), [page, category])

  async function open(slug) {
    setPostError('')
    try {
      const r = await getNewsPost(slug)
      setPost(r.results)
    } catch {
      setPostError('Could not load this post')
    }
  }

  return (
    <>
      <PageHeader title="News" subtitle="Announcements and updates" />
      {cats.data?.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-1.5">
          {[{ category: '', count: null }, ...cats.data].map((c) => (
            <button
              key={c.category || 'all'}
              className={`chip ${category === c.category ? 'chip-on' : 'chip-off'}`}
              aria-pressed={category === c.category}
              onClick={() => {
                setCategory(c.category)
                setPage(1)
              }}
            >
              {c.category || 'All'}
              {c.count != null && <span className="opacity-70">{c.count}</span>}
            </button>
          ))}
        </div>
      )}
      {postError && <p className="mb-4 text-sm text-red-600">{postError}</p>}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox error={error} onRetry={reload} />
      ) : !data.results?.length ? (
        <Empty icon="megaphone">No news posts yet.</Empty>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.results.map((p) => (
              <article key={p.slug} className="card flex flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="relative">
                  {p.image ? (
                    <img className="h-40 w-full object-cover" src={p.image} alt="" loading="lazy" />
                  ) : (
                    <div className="grid h-40 place-items-center bg-gradient-to-br from-indigo-50 to-slate-50 text-slate-300 dark:from-slate-800 dark:to-slate-900">
                      <Icon name="megaphone" className="size-10" />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-indigo-700 uppercase shadow-sm">
                    {p.category || 'General'}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-slate-400">{day(p.created_at)}</p>
                  <h2 className="mt-1 line-clamp-2 font-semibold text-slate-900 dark:text-white">{p.title}</h2>
                  {p.excerpt && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.excerpt}</p>}
                  <button className="btn-outline mt-auto w-full pt-2.5" onClick={() => open(p.slug)}>Read more</button>
                </div>
              </article>
            ))}
          </div>
          <Pagination page={page} total={data.total} size={PAGE_SIZE} onChange={(n) => { setPage(n); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
        </>
      )}

      <Modal open={!!post} onClose={() => setPost(null)} title={post?.title} size="lg">
        {post && (
          <>
            <p className="mb-3 text-sm text-slate-500">
              {post.category || 'General'}
              {post.created_at ? ` · ${day(post.created_at)}` : ''}
            </p>
            {post.image && <img className="mb-4 w-full rounded-lg" src={post.image} alt="" />}
            <RichHtml html={post.content} className="text-slate-700 dark:text-slate-300" />
          </>
        )}
      </Modal>
    </>
  )
}
