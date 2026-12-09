import { Outlet } from 'react-router';
import { SkyPage } from './SkyPage';

/** The course listing and course details. */
export function CatalogueLayout() {
  return (
    <SkyPage>
      <Outlet />
    </SkyPage>
  );
}
