import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { setSession } from './api/client'

// The standalone superadmin app's "Open admin panel" hands over an institute
// login as #admin_token=… (a URL fragment never reaches a server). Make it the
// session, drop it from the address bar and open the admin panel.
try {
  const handed = new URLSearchParams(window.location.hash.slice(1)).get('admin_token')
  if (handed) {
    setSession({ role: 'admin', token: handed, user: {} })
    const path = /^\/admin(\/|$)/.test(window.location.pathname) ? window.location.pathname : '/admin/dashboard'
    window.history.replaceState(null, '', path + window.location.search)
  }
} catch {
  // storage blocked: the admin login page still works
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
