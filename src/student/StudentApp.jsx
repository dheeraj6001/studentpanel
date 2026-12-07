import { createContext, useContext } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useApi } from '../api/useApi'
import RequireRole from '../auth/RequireRole'
import PanelLayout from '../components/PanelLayout'
import { getMe } from './api'
import Attendance from './pages/Attendance'
import Bookmarks from './pages/Bookmarks'
import Books from './pages/Books'
import Checkin from './pages/Checkin'
import Dashboard from './pages/Dashboard'
import Documents from './pages/Documents'
import Exam from './pages/Exam'
import Login from './pages/Login'
import News from './pages/News'
import Packages from './pages/Packages'
import Reports from './pages/Reports'
import Result from './pages/Result'
import Settings from './pages/Settings'
import Tests from './pages/Tests'

// Same menu as backend/app/templates/students/partials/sidemenu.html.
// `module` items hide when the superadmin has that module off for the institute.
const NAV = [
  { section: 'Overview', items: [{ to: '/student/dashboard', label: 'Dashboard', icon: 'dashboard' }] },
  {
    section: 'Learn',
    items: [
      { to: '/student/tests', label: 'My tests', icon: 'tests' },
      { to: '/student/reports', label: 'My reports', icon: 'results', match: ['/student/reports', '/student/results', '/student/solution'] },
      { to: '/student/bookmarks', label: 'Bookmarks', icon: 'bookmark' },
      { to: '/student/books', label: 'Books', icon: 'book', module: 'ebooks' },
    ],
  },
  {
    section: 'Institute',
    items: [
      { to: '/student/attendance', label: 'Attendance', icon: 'calendarCheck', module: 'attendance' },
      { to: '/student/documents', label: 'Documents', icon: 'documents', module: 'documents' },
      { to: '/student/news', label: 'News', icon: 'megaphone' },
    ],
  },
  {
    section: 'Account',
    items: [
      { to: '/student/packages', label: 'Packages', icon: 'packages', module: 'tests' },
      { to: '/student/settings', label: 'Settings', icon: 'settings' },
    ],
  },
]

const ModulesContext = createContext(null)
// The institute's enabled modules, or null while unknown (show everything).
// eslint-disable-next-line react-refresh/only-export-components
export const useStudentModules = () => useContext(ModulesContext)

function Shell() {
  const me = useApi(() => getMe().catch(() => null))
  const modules = me.data?.modules || null
  return (
    <ModulesContext.Provider value={modules}>
      <PanelLayout brand="Student" subtitle="Learning portal" roleLabel="Student" nav={NAV} modules={modules} profilePath="/student/settings" />
    </ModulesContext.Provider>
  )
}

function SolutionRedirect() {
  const { attemptId } = useParams()
  return <Navigate to={`/student/results/${attemptId}#review`} replace />
}

export default function StudentApp() {
  const guard = (el) => <RequireRole role="student">{el}</RequireRole>
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="exam/:testId" element={guard(<Exam />)} />
      <Route element={guard(<Shell />)}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tests" element={<Tests />} />
        <Route path="reports" element={<Reports />} />
        <Route path="results/:attemptId" element={<Result />} />
        <Route path="solution/:attemptId" element={<SolutionRedirect />} />
        <Route path="bookmarks" element={<Bookmarks />} />
        <Route path="bookmarked-question" element={<Navigate to="/student/bookmarks" replace />} />
        <Route path="books" element={<Books />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="attendance/checkin" element={<Checkin />} />
        <Route path="documents" element={<Documents />} />
        <Route path="news" element={<News />} />
        <Route path="packages" element={<Packages />} />
        <Route path="settings" element={<Settings />} />
        <Route path="profile" element={<Navigate to="/student/settings" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/student/dashboard" replace />} />
    </Routes>
  )
}
