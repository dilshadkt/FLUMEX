import { Route, Routes, MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthContext } from '@/features/auth/AuthContext';
import { LocationProbe, TEST_ADMIN, TEST_USER } from '@/test/render';
import type { UserDto } from '@app/shared';
import { AdminRoute } from './AdminRoute';
import { LearnerRoute } from './LearnerRoute';
import { ProtectedRoute } from './ProtectedRoute';

const GUARDS = { protected: ProtectedRoute, admin: AdminRoute, learner: LearnerRoute };

function renderGuarded(
  guard: keyof typeof GUARDS,
  user: UserDto | null,
  path: string,
  { hasLoggedOut = false } = {},
) {
  const Guard = GUARDS[guard];
  return render(
    <AuthContext.Provider
      value={{ status: user ? 'authenticated' : 'anonymous', user, hasLoggedOut }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LocationProbe />} />
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/admin" element={<p>Admin area</p>} />
          <Route element={<Guard />}>
            <Route path="/bookings" element={<p>My bookings</p>} />
            <Route path="/admin/courses" element={<p>Course management</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProtectedRoute', () => {
  it('sends an anonymous visitor to login and remembers where they were going', () => {
    renderGuarded('protected', null, '/bookings?status=pending');

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/login?redirect=%2Fbookings%3Fstatus%3Dpending',
    );
    expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
  });

  it('sends someone who just logged out home, without remembering the page', () => {
    renderGuarded('protected', null, '/bookings', { hasLoggedOut: true });

    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(screen.queryByTestId('location')).not.toBeInTheDocument();
  });

  it('renders the page for a signed-in user', () => {
    renderGuarded('protected', TEST_USER, '/bookings');

    expect(screen.getByText('My bookings')).toBeInTheDocument();
  });
});

describe('AdminRoute', () => {
  it('sends an anonymous visitor to login', () => {
    renderGuarded('admin', null, '/admin/courses');

    expect(screen.getByTestId('location')).toHaveTextContent('/login?redirect=%2Fadmin%2Fcourses');
  });

  it('sends an admin who just logged out home', () => {
    renderGuarded('admin', null, '/admin/courses', { hasLoggedOut: true });

    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('sends a signed-in non-admin home, without showing the admin page', () => {
    renderGuarded('admin', TEST_USER, '/admin/courses');

    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(screen.queryByText('Course management')).not.toBeInTheDocument();
  });

  it('lets an admin in', () => {
    renderGuarded('admin', TEST_ADMIN, '/admin/courses');

    expect(screen.getByText('Course management')).toBeInTheDocument();
  });
});

describe('LearnerRoute', () => {
  it('shows a learner their own area', () => {
    renderGuarded('learner', TEST_USER, '/bookings');

    expect(screen.getByText('My bookings')).toBeInTheDocument();
  });

  it('sends an admin to the admin area instead', () => {
    renderGuarded('learner', TEST_ADMIN, '/bookings');

    expect(screen.getByText('Admin area')).toBeInTheDocument();
    expect(screen.queryByText('My bookings')).not.toBeInTheDocument();
  });
});
