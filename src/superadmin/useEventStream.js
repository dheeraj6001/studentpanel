import { useEffect, useState } from 'react'

// Follows one of the backend's live streams (LiveChatStore.stream). Each "put"
// event is { path, data }: path "/" replaces everything (data null = empty),
// "/<key>" sets one entry. Returns { data, status } with status
// 'connecting' | 'live' | 'reconnecting' | 'closed'.
export function useEventStream(url) {
  const [state, setState] = useState({ url: null, data: {}, status: 'connecting' })

  useEffect(() => {
    if (!url) return
    // EventSource sends the access_token cookie; it cannot send a Bearer header.
    const es = new EventSource(url, { withCredentials: true })
    es.addEventListener('open', () => setState((s) => ({ ...s, url, status: 'live' })))
    es.addEventListener('put', (e) => {
      const { path, data } = JSON.parse(e.data)
      setState((s) => {
        const base = s.url === url ? s.data : {}
        const next = path === '/' ? data || {} : { ...base, [path.slice(1)]: data }
        return { url, data: next, status: 'live' }
      })
    })
    es.addEventListener('error', () =>
      setState((s) => ({ ...s, status: es.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting' })),
    )
    return () => es.close()
  }, [url])

  // Until the first event for this url arrives, show nothing from an older one.
  return state.url === url ? state : { data: {}, status: 'connecting' }
}
