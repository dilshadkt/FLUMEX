import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { loginPathWithRedirect } from '@/lib/redirect';

/**
 * Signed-in users only; others go to login and come back here afterwards. Someone who chose to
 * log out goes home instead: the next person to log in may be somebody else.
 */
export function ProtectedRoute() {
  const { user, hasLoggedOut } = useAuth();
  const location = useLocation();
  if (!user) {
    if (hasLoggedOut) return <Navigate to="/" replace />;
    return <Navigate to={loginPathWithRedirect(location.pathname + location.search)} replace />;
  }
  return <Outlet />;
}
