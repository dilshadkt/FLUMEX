import { Navigate, Outlet, useSearchParams } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { REDIRECT_PARAM, safeRedirectPath } from '@/lib/redirect';

/** Login and register: a signed-in user is sent on to where they were going. */
export function GuestRoute() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  if (user) return <Navigate to={safeRedirectPath(searchParams.get(REDIRECT_PARAM))} replace />;
  return <Outlet />;
}
