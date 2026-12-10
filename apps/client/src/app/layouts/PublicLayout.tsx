import { Outlet } from 'react-router';
import { SkyPage } from './SkyPage';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500 sm:px-6">
        Flumex · Payments run in Razorpay test mode. Times are shown in your local time zone.
      </div>
    </footer>
  );
}

/** Pages open to everyone that have no layout of their own: the 404. */
export function PublicLayout() {
  return (
    <SkyPage>
      <Outlet />
    </SkyPage>
  );
}
