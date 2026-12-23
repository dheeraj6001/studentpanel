import { Navigate, Route, Routes } from 'react-router-dom'
import RequireRole from '../auth/RequireRole'
import LoginScreen from '../components/LoginScreen'
import PanelLayout from '../components/PanelLayout'
import ApiDocs from './pages/ApiDocs'
import Dashboard from './pages/Dashboard'
import DbSchema from './pages/DbSchema'
import Enquiries from './pages/Enquiries'
import Health from './pages/Health'
import Institutes from './pages/Institutes'
import LiveChat from './pages/LiveChat'
import Profile from './pages/Profile'
import Questions from './pages/Questions'
import Students from './pages/Students'
import Support from './pages/Support'
import Tests from './pages/Tests'
import Ticket from './pages/Ticket'
import Usage from './pages/Usage'

// Same menu as backend/app/templates/superadmin/partials/sidemenu.html.
const NAV = [
  { section: 'Overview', items: [{ to: '/superadmin/dashboard', label: 'Dashboard', icon: 'dashboard' }] },
  {
    section: 'Manage',
    items: [
      { to: '/superadmin/institutes', label: 'Institutes', icon: 'building' },
      { to: '/superadmin/students', label: 'Students', icon: 'users' },
      { to: '/superadmin/tests', label: 'Tests', icon: 'tests' },
      { to: '/superadmin/questions', label: 'Questions', icon: 'help' },
    ],
  },
  {
    section: 'Engage',
    items: [
      { to: '/superadmin/enquiry', label: 'Enquiries', icon: 'mail' },
      { to: '/superadmin/support', label: 'Support tickets', icon: 'lifebuoy' },
      { to: '/superadmin/livechat', label: 'Live chat', icon: 'chat' },
    ],
  },
  {
    section: 'System',
    items: [
      { to: '/superadmin/usage', label: 'Module usage', icon: 'results' },
      { to: '/superadmin/health', label: 'System health', icon: 'activity' },
      { to: '/superadmin/api-docs', label: 'API docs', icon: 'list' },
      { to: '/superadmin/database', label: 'Database', icon: 'database' },
    ],
  },
]

export default function SuperadminApp() {
  return (
    <Routes>
      <Route path="login" element={<LoginScreen role="superadmin" title="Super Admin" subtitle="Sign in to manage the platform" home="/superadmin/dashboard" />} />
      <Route
        element={
          <RequireRole role="superadmin">
            <PanelLayout brand="CloudSolutions" subtitle="Super Admin" roleLabel="Superadmin" nav={NAV} profilePath="/superadmin/profile" accent="indigo" />
          </RequireRole>
        }
      >
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="institutes" element={<Institutes />} />
        <Route path="students" element={<Students />} />
        <Route path="tests" element={<Tests />} />
        <Route path="questions" element={<Questions />} />
        <Route path="enquiry" element={<Enquiries />} />
        <Route path="support" element={<Support />} />
        <Route path="support/:ticketId" element={<Ticket />} />
        <Route path="livechat" element={<LiveChat />} />
        <Route path="usage" element={<Usage />} />
        <Route path="health" element={<Health />} />
        <Route path="api-docs" element={<ApiDocs />} />
        <Route path="database" element={<DbSchema />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/superadmin/dashboard" replace />} />
    </Routes>
  )
}
