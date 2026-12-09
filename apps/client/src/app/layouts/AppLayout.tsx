import { Outlet } from 'react-router';
import { SiteFooter } from './PublicLayout';
import { SiteHeader } from './SiteHeader';

/** Signed-in pages (checkout, my bookings, payments): a narrower reading width. */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
