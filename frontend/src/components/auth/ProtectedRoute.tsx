import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth'
import type { ReactNode } from 'react'

/** Renders children only for authenticated users; otherwise sends them to /login,
 *  remembering where they were trying to go so we can come back after login. */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()

  if (loading) {
    return <div className="center-state">Loading…</div>
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  }
  return <>{children}</>
}
