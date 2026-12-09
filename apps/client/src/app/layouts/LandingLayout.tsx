import { Outlet } from 'react-router';
import { SiteHeader } from './SiteHeader';

/** The marketing home page: the header floats over a full-bleed page that brings its own footer. */
export function LandingLayout() {
  return (
    <div className="min-h-dvh bg-white">
      <SiteHeader overlay />
      <Outlet />
    </div>
  );
}
