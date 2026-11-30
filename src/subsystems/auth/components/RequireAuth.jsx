import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../../hooks/useAuth'
import { SkeletonProfile } from '../../../components/Skeleton.jsx'

/**
 * Guards routes that call `requireAuth` endpoints on the server.
 * Waits for the stored token to be checked (GET /auth/profile) before deciding.
 */
export default function RequireAuth({ children, disallowAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <main className="flex-grow w-full px-4 py-20">
        <SkeletonProfile />
      </main>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (disallowAdmin && isAdmin) {
    return <Navigate to="/admin" replace />
  }

  return children
}

