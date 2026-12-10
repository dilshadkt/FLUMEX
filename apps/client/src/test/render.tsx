import type { UserDto } from '@app/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { AuthContext, type AuthContextValue } from '@/features/auth/AuthContext';

/** No retries and no cache between tests, so failures show up at once and never leak. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
}

export const TEST_USER: UserDto = {
  id: 'u1',
  name: 'Alice Test',
  email: 'alice@example.com',
  role: 'user',
  createdAt: '2031-01-01T00:00:00.000Z',
};

export const TEST_ADMIN: UserDto = { ...TEST_USER, id: 'a1', name: 'Admin Test', role: 'admin' };

/** Shows where the router currently is, so tests can assert a redirect happened. */
export function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

interface RenderOptions {
  path?: string;
  /** The route pattern `ui` is mounted on, for pages that read params. */
  route?: string;
  user?: UserDto | null;
}

/** Renders a page the way the app does: router, query client and auth context around it. */
export function renderWithProviders(
  ui: ReactElement,
  { path = '/', route = '*', user = TEST_USER }: RenderOptions = {},
) {
  const auth: AuthContextValue = {
    status: user ? 'authenticated' : 'anonymous',
    user,
  };
  const queryClient = createTestQueryClient();
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={auth}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={route} element={ui} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>,
    ),
  };
}
