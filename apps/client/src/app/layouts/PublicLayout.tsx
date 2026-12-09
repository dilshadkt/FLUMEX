import { Outlet } from 'react-router';
import { SiteHeader } from './SiteHeader';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 sm:px-6">
        Flumex · Payments run in Razorpay test mode. Times are shown in your local time zone.
      </div>
    </footer>
  );
}

/** Course listing, course details, auth pages and 404: open to everyone. */
export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
