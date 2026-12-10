import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { loginPathWithRedirect } from '@/lib/redirect';

/**
 * Admins only. This only hides screens; the server checks the role on every admin endpoint.
 */
export function AdminRoute() {
  const { user, isAdmin, hasLoggedOut } = useAuth();
  const location = useLocation();
  if (!user) {
    // As in ProtectedRoute: logging out does not remember the page for the next login.
    if (hasLoggedOut) return <Navigate to="/" replace />;
    return <Navigate to={loginPathWithRedirect(location.pathname + location.search)} replace />;
  }
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
