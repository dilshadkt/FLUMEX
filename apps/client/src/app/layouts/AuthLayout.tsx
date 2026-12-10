import { Outlet } from 'react-router';
import { SiteHeader } from './SiteHeader';
import { SkyBackdrop } from './SkyPage';

/** Log in and sign up: the form floats in the middle of the home page's sky. */
export function AuthLayout() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-sky-wash">
      <SkyBackdrop />
      <SiteHeader />
      <main
        id="main"
        className="relative flex flex-1 items-center justify-center px-3 py-8 sm:px-6"
      >
        <Outlet />
      </main>
    </div>
  );
}
