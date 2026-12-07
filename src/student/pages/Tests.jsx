import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../../api/useApi'
import { getCatalog, getMyAttempts } from '../api'
import Icon from '../../components/Icon'
import { Badge, Empty, ErrorBox, Loading, PageHeader } from '../../components/Status'

export default function Tests() {
  const { data, error, loading, reload } = useApi(() =>
    Promise.all([getCatalog(), getMyAttempts().catch(() => ({ attempts: [] }))]).then(([c, a]) => ({
      groups: c.groups || [],
      attempts: a.attempts || [],
    })),
  )
  const [pkg, setPkg] = useState('')
  const [search, setSearch] = useState('')
  const [subject, setSubject] = useState('')

  const { done, pending } = useMemo(() => {
    const att = data?.attempts || []
    return {
      done: new Set(att.filter((a) => a.status === 'submitted').map((a) => a.test_id)),
      pending: new Set(att.filter((a) => a.status === 'in_progress').map((a) => a.test_id)),
    }
  }, [data])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const { groups } = data
  const subjects = [...new Set(groups.flatMap((g) => g.tests.flatMap((t) => t.subject_names || [])))].sort()
  const q = search.trim().toLowerCase()
  const visible = groups
    .filter((g) => !pkg || g.package_id === pkg)
    .map((g) => ({
      ...g,
      tests: g.tests.filter(
        (t) =>
          (!q || `${t.test_name || ''} ${t.description || ''}`.toLowerCase().includes(q)) &&
          (!subject || (t.subject_names || []).includes(subject)),
      ),
    }))
    .filter((g) => g.tests.length)
  const total = groups.reduce((n, g) => n + g.tests.length, 0)

  return (
    <>
      <PageHeader title="My tests" subtitle={`${total} test${total === 1 ? '' : 's'} from the packages you're enrolled in`} />

      {total > 0 && (
        <div className="mb-6 flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-72">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-slate-400" />
            <input type="search" className="input pl-10" placeholder="Search tests" aria-label="Search tests" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {groups.length > 1 && (
            <select className="select" value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Filter by package">
              <option value="">All packages</option>
              {groups.map((g) => (
                <option key={g.package_id} value={g.package_id}>
                  {g.package_name} ({g.tests.length})
                </option>
              ))}
            </select>
          )}
          {subjects.length > 1 && (
            <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject">
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {total === 0 ? (
        <Empty icon="tests" action={<Link className="btn mt-1" to="/student/packages">Browse packages</Link>}>
          No tests assigned yet. Packages you&apos;re enrolled in will show up here.
        </Empty>
      ) : visible.length === 0 ? (
        <Empty icon="search">No tests match your filters.</Empty>
      ) : (
        <div className="space-y-8">
          {visible.map((g) => (
            <section key={g.package_id}>
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <Icon name="packages" className="size-5 text-slate-400" /> {g.package_name}
                <Badge>{g.tests.length} test{g.tests.length === 1 ? '' : 's'}</Badge>
              </h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {g.tests.map((t) => {
                  const isPending = pending.has(t._id)
                  const isDone = done.has(t._id)
                  return (
                    <div key={t._id} className="card flex flex-col transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:hover:border-indigo-500/30">
                      <div className="flex items-start gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
                          <Icon name="tests" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="line-clamp-2 pt-0.5 font-semibold text-slate-900 dark:text-white">{t.test_name || 'Untitled test'}</h3>
                          {isDone && <Badge tone="ok">Attempted</Badge>}
                        </div>
                      </div>
                      {t.subject_names?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {t.subject_names.map((s) => <Badge key={s}>{s}</Badge>)}
                        </div>
                      )}
                      {t.description && <p className="mt-3 line-clamp-2 text-sm text-slate-500">{t.description}</p>}
                      <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 rounded-xl bg-slate-50 py-3 text-center dark:divide-slate-800 dark:bg-slate-800/50">
                        {[
                          ['Questions', t.total_qs || t.questions?.length],
                          ['Marks', t.max_score],
                          ['Minutes', t.time_limit],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <p className="text-lg font-semibold text-slate-900 tabular-nums dark:text-white">{value || '—'}</p>
                            <p className="text-xs text-slate-500">{label}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-auto pt-5">
                        <Link className={`btn w-full ${isPending ? 'bg-amber-500 hover:bg-amber-400' : isDone ? 'bg-emerald-600 hover:bg-emerald-500' : ''}`} to={`/student/exam/${t._id}`}>
                          <Icon name={isDone && !isPending ? 'refresh' : 'play'} className="size-3.5" />
                          {isPending ? 'Resume test' : isDone ? 'Retake test' : 'Start test'}
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
