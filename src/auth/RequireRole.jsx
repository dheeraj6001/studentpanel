import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

// Shows children only to a session of `role`; anyone else goes to that
// panel's login page, which sends them back here afterwards.
export default function RequireRole({ role, children }) {
  const { session } = useAuth()
  const location = useLocation()
  if (session?.role !== role) {
    return <Navigate to={`/${role}/login`} replace state={{ from: location.pathname + location.search }} />
  }
  return children
}
