import { useApi } from '../../api/useApi'
import { getDocuments } from '../api'
import Icon from '../../components/Icon'
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'

export default function Documents() {
  const { data, error, loading, reload } = useApi(() => getDocuments().then((r) => r.results || []))

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  return (
    <>
      <PageHeader title="Documents" subtitle="Notes, PDFs and study material from your packages" />
      {data.length === 0 ? (
        <Empty icon="documents">No documents available.</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.map((d) => (
            <a
              className="card group flex flex-col overflow-hidden p-0 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:hover:border-indigo-500/30"
              key={d._id}
              href={d.file_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                {d.cover_image ? (
                  <img className="size-full object-cover" src={d.cover_image} alt="" />
                ) : (
                  <div className="grid size-full place-items-center text-slate-300 dark:text-slate-600">
                    <Icon name="documents" className="size-14" strokeWidth={1.2} />
                  </div>
                )}
              </div>
              <div className="flex flex-1 items-start justify-between gap-3 p-4">
                <h3 className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">{d.title}</h3>
                <Icon
                  name="external"
                  className="size-4 shrink-0 text-slate-400 transition group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                />
              </div>
            </a>
          ))}
        </div>
      )}
    </>
  )
}
