import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // The FastAPI backend (backend/main.py). In dev, API calls go to the Vite
  // server and are proxied there, so the browser sees one origin: no CORS
  // setup is needed and the backend's access_token cookie just works.
  const backend = env.VITE_BACKEND_URL || 'http://localhost:8000'
  // The backend picks the institute from the Host header. A local backend
  // keeps the browser's Host (localhost:5173, registered as an institute's
  // site_url); a remote one (eg. https://psofts.com) needs its own Host.
  const changeOrigin = !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(backend)
  const target = { target: backend, changeOrigin }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/auth': target,
        '/api': target,
        '/assets': target,
      },
    },
  }
})
