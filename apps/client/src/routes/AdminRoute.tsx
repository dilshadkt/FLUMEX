import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { loginPathWithRedirect } from '@/lib/redirect';

/**
 * Admins only. This only hides screens; the server checks the role on every admin endpoint.
 */
export function AdminRoute() {
  const { user, isAdmin } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to={loginPathWithRedirect(location.pathname + location.search)} replace />;
  }
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
