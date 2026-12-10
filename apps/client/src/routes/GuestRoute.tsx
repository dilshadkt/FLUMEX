import { Navigate, Outlet, useSearchParams } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { pathAfterLogin, REDIRECT_PARAM } from '@/lib/redirect';

/** Login and register: a signed-in user is sent on to where they were going. */
export function GuestRoute() {
  const { user, isAdmin } = useAuth();
  const [searchParams] = useSearchParams();
  if (user) {
    return <Navigate to={pathAfterLogin(searchParams.get(REDIRECT_PARAM), isAdmin)} replace />;
  }
  return <Outlet />;
}
