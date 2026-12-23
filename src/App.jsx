import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { ToastProvider } from './components/Toast'

// One app, one URL space per panel (matching the backend's own panel URLs).
// Each panel is its own bundle, so a student never downloads the admin code.
//   /student/*     student panel
//   /admin/*       institute admin panel
//   /superadmin/*  platform owner panel
const StudentApp = lazy(() => import('./student/StudentApp'))
const AdminApp = lazy(() => import('./admin/AdminApp'))
const SuperadminApp = lazy(() => import('./superadmin/SuperadminApp'))

function Fallback() {
  return <div className="grid min-h-screen place-items-center text-sm text-slate-400">Loading…</div>
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        {/* No transitions: a session switch (login, "open admin as", back to
            superadmin) and the navigation that goes with it render together,
            so a route guard never sees the new session on the old page. */}
        <BrowserRouter useTransitions={false}>
          <Suspense fallback={<Fallback />}>
            <Routes>
              <Route path="/student/*" element={<StudentApp />} />
              <Route path="/admin/*" element={<AdminApp />} />
              <Route path="/superadmin/*" element={<SuperadminApp />} />
              <Route path="*" element={<Navigate to="/student/dashboard" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
