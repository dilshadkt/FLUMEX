import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/features/auth/hooks';

/**
 * The learner's own area (dashboard, courses, payments). Admins do not book seats, so they go
 * to the admin area instead. Use inside `ProtectedRoute`, which handles signed-out visitors.
 */
export function LearnerRoute() {
  const { isAdmin } = useAuth();
  if (isAdmin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}
