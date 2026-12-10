import { Outlet } from 'react-router';
import { SkyPage } from './SkyPage';

/** The course listing and course details, as wide as the profile area. */
export function CatalogueLayout() {
  return (
    <SkyPage wide>
      <Outlet />
    </SkyPage>
  );
}
