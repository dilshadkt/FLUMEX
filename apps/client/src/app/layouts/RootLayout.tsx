import { Outlet, ScrollRestoration, useNavigation } from 'react-router';
import { MockModeBanner } from './MockModeBanner';

/** Wraps every route: a top progress bar while a lazy page loads, and scroll restoration. */
export function RootLayout() {
  const navigation = useNavigation();
  const isNavigating = navigation.state !== 'idle';

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-white px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div
        role="progressbar"
        aria-label="Loading page"
        aria-hidden={!isNavigating}
        className={
          isNavigating ? 'fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-brand-500' : 'hidden'
        }
      />
      <MockModeBanner />
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
