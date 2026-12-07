import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

// Shared state for the superadmin list pages: filters (institute kept in the
// URL as ?institute_id= so dashboard links land filtered), paging, and the
// current page of rows from `fetchPage(query)` -> { results, total }.
export function useListState(fetchPage, initial = {}, { size: initialSize = 20 } = {}) {
  const [params, setParams] = useSearchParams()
  const [filters, setFilters] = useState(() => ({ ...initial, institute: params.get('institute_id') || '' }))
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(initialSize)
  const [result, setResult] = useState({ key: null, rows: [], total: 0, error: '' })
  const [version, setVersion] = useState(0)
  // A list is loading until the answer for the current query arrives.
  const key = JSON.stringify([page, size, filters, version])
  const list = { ...result, loading: result.key !== key }

  const setFilter = useCallback(
    (k, v) => {
      setFilters((f) => ({ ...f, [k]: v }))
      setPage(1)
      if (k === 'institute') {
        setParams(
          (p) => {
            const n = new URLSearchParams(p)
            if (v) n.set('institute_id', v)
            else n.delete('institute_id')
            return n
          },
          { replace: true },
        )
      }
    },
    [setParams],
  )

  useEffect(() => {
    let cancelled = false
    const q = { page, size, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null)) }
    fetchPage(q)
      .then((d) => !cancelled && setResult({ key, rows: d.results || [], total: d.total || 0, error: '' }))
      .catch((e) => !cancelled && setResult({ key, rows: [], total: 0, error: e.message }))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setRows = useCallback((fn) => setResult((l) => ({ ...l, rows: fn(l.rows) })), [])
  // After deleting the last row on a page, step back a page.
  const rowCount = result.rows.length
  const afterRemove = useCallback(
    (count = 1) => {
      if (rowCount <= count && page > 1) setPage(page - 1)
      else reload()
    },
    [rowCount, page, reload],
  )

  return { filters, setFilter, page, setPage, size, setSize: (n) => { setSize(n); setPage(1) }, list, reload, setRows, afterRemove }
}
