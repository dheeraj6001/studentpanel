import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import { setUnauthorizedHandler } from './api/client'
import { logout, useSession } from './auth/auth'
import { MENU } from './data/menu'
import { hasFeature, homePath } from './lib/features'
import AdminLayout from './components/AdminLayout'
import { AttendancePage, AttendanceReportPage, AttendanceSessionPage } from './pages/attendance'
import { BlogEditorPage, BlogPage, EnquiriesPage, FeesPage, InvoicesPage, MetaAdsPage } from './pages/business'
import ChatPage from './pages/chat'
import DashboardPage from './pages/DashboardPage'
import { BookEditorPage, CategoriesPage, DocumentsPage, EbooksPage, PackageDetailPage, PackagesPage } from './pages/library'
import { TopicsPage } from './pages/topics'
import { VideosPage } from './pages/videos'
import LoginPage from './pages/LoginPage'
import { SettingsPage, SupportPage, ThemeCustomizePage, ThemeSectionsPage, ThemesPage, TicketDetailPage, UsersPage } from './pages/settings'
import {
  CertificateDesignerPage,
  CertificatesPage,
  IdCardDesignerPage,
  IdCardsPage,
  MarksEntryPage,
  OfflineExamsPage,
  OfflineReportPage,
  StudentDetailPage,
  StudentsPage,
} from './pages/students'
import {
  AiGeneratorPage,
  ImportQuestionsPage,
  ImportTestPage,
  PassageDetailPage,
  PassagesPage,
  QuestionEditorPage,
  QuestionsPage,
  ReportDetailPage,
  ReportsPage,
  TestDetailPage,
  TestsPage,
} from './pages/tests'

/** Every admin page: [path, element]. Mirrors backend/app/templates/admin. Mounted at /admin/* by src/App.jsx. */
const PAGES = [
  ['/admin/dashboard', <DashboardPage />],
  // Students
  ['/admin/students', <StudentsPage />],
  ['/admin/students/:id', <StudentDetailPage />],
  ['/admin/idcards', <IdCardsPage />],
  ['/admin/idcards/designer', <IdCardDesignerPage />],
  ['/admin/offline-exams', <OfflineExamsPage />],
  ['/admin/offline-exams/:id/marks', <MarksEntryPage />],
  ['/admin/offline-exams/:id/report', <OfflineReportPage />],
  ['/admin/certificates', <CertificatesPage />],
  ['/admin/certificates/designer', <CertificateDesignerPage />],
  // Attendance
  ['/admin/attendance', <AttendancePage />],
  ['/admin/attendance/report', <AttendanceReportPage />],
  ['/admin/attendance/:id', <AttendanceSessionPage />],
  // Tests
  ['/admin/tests', <TestsPage />],
  ['/admin/tests/import', <ImportTestPage />],
  ['/admin/tests/:id', <TestDetailPage />],
  ['/admin/questions', <QuestionsPage />],
  ['/admin/questions/new', <QuestionEditorPage mode="new" />],
  ['/admin/questions/syllabus', <Navigate to="/admin/questions/topics" replace />],
  ['/admin/questions/topics', <TopicsPage />],
  ['/admin/questions/import', <ImportQuestionsPage />],
  ['/admin/questions/:id/edit', <QuestionEditorPage mode="edit" />],
  ['/admin/passages', <PassagesPage />],
  ['/admin/passages/:id', <PassageDetailPage />],
  ['/admin/reports', <ReportsPage />],
  ['/admin/reports/:id', <ReportDetailPage />],
  ['/admin/ai/generate', <AiGeneratorPage />],
  // Packages & library
  ['/admin/packages', <PackagesPage />],
  ['/admin/packages/:id', <PackageDetailPage />],
  ['/admin/ebooks', <EbooksPage />],
  ['/admin/ebooks/new', <BookEditorPage />],
  ['/admin/ebooks/:id', <BookEditorPage />],
  ['/admin/documents', <DocumentsPage />],
  ['/admin/videos', <VideosPage />],
  ['/admin/categories', <CategoriesPage />],
  // Business
  ['/admin/fees', <FeesPage />],
  ['/admin/invoices', <InvoicesPage />],
  ['/admin/enquiries', <EnquiriesPage />],
  ['/admin/chat', <ChatPage />],
  ['/admin/meta-ads', <MetaAdsPage />],
  ['/admin/blog', <BlogPage />],
  ['/admin/blog/new', <BlogEditorPage />],
  ['/admin/blog/:id', <BlogEditorPage />],
  // Settings
  ['/admin/settings', <SettingsPage />],
  ['/admin/themes', <ThemesPage />],
  ['/admin/themes/customize', <ThemeCustomizePage />],
  ['/admin/themes/sections', <ThemeSectionsPage />],
  ['/admin/users', <UsersPage />],
  ['/admin/support', <SupportPage />],
  ['/admin/support/:id', <TicketDetailPage />],
]

/** Only lets signed-in admins through; everyone else goes to /login (and comes back after). */
function RequireAuth({ children }) {
  const user = useSession()
  const location = useLocation()
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  return children
}

/** Pages the vendor hasn't enabled bounce to the first page they do have. */
function RequireFeature({ children }) {
  const user = useSession()
  const { pathname } = useLocation()
  if (!hasFeature(user?.features, pathname)) return <Navigate to={homePath(MENU, user?.features)} replace />
  return children
}

/** When the backend says the token is no longer valid, sign out and show the login page. */
function SessionWatcher() {
  const navigate = useNavigate()
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      navigate('/admin/login', { replace: true, state: { expired: true } })
    })
  }, [navigate])
  return null
}

/** The admin pages use their own colours and font; `admin-panel` on <html> switches the page chrome over (index.css). */
function useAdminChrome() {
  useEffect(() => {
    const root = document.documentElement
    const title = document.title
    root.classList.add('admin-panel')
    document.title = 'Admin'
    return () => {
      root.classList.remove('admin-panel')
      document.title = title
    }
  }, [])
}

// Routes are relative to /admin (the parent route in src/App.jsx).
const rel = (path) => path.replace(/^\/admin\/?/, '')

export default function AdminApp() {
  const user = useSession()
  useAdminChrome()
  return (
    <>
      <SessionWatcher />
      <Routes>
        <Route path="login" element={user ? <Navigate to={homePath(MENU, user.features)} replace /> : <LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <RequireFeature>
                <AdminLayout />
              </RequireFeature>
            </RequireAuth>
          }
        >
          {PAGES.map(([path, element]) => (
            <Route key={path} path={rel(path)} element={element} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to={user ? homePath(MENU, user.features) : '/admin/login'} replace />} />
      </Routes>
    </>
  )
}
