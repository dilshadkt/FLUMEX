import { Outlet } from 'react-router';
import { SkyPage } from './SkyPage';

/** Signed-in pages outside the profile area (checkout), on the same sky as the rest. */
export function AppLayout() {
  return (
    <SkyPage>
      <Outlet />
    </SkyPage>
  );
}
