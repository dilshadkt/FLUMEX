import { Navigate, useLocation } from 'react-router';

/** Sends an old URL to its new home, keeping the query string (e.g. a status filter). */
export function RedirectKeepingSearch({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={{ pathname: to, search }} replace />;
}
