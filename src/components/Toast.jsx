import { createContext, useCallback, useContext, useRef, useState } from 'react'

const ToastContext = createContext(() => {})

// toast('Saved') or toast('Failed', 'bad')
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null)
  const timer = useRef(null)
  const toast = useCallback((text, tone = 'ok') => {
    setMsg({ text, tone })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(null), 2800)
  }, [])
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
        {msg && (
          <div className={`rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${msg.tone === 'bad' ? 'bg-red-600' : 'bg-slate-900 dark:bg-slate-700'}`}>{msg.text}</div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext)
