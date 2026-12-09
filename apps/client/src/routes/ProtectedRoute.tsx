import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { loginPathWithRedirect } from '@/lib/redirect';

/** Signed-in users only; others go to login and come back here afterwards. */
export function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to={loginPathWithRedirect(location.pathname + location.search)} replace />;
  }
  return <Outlet />;
}
