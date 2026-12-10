import { createBrowserRouter, Navigate } from 'react-router';
import { FullPageLoader } from '@/components/feedback/LoadingState';
import { AdminRoute } from '@/routes/AdminRoute';
import { GuestRoute } from '@/routes/GuestRoute';
import { LearnerRoute } from '@/routes/LearnerRoute';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { RedirectKeepingSearch } from '@/routes/RedirectKeepingSearch';
import { AdminLayout } from './layouts/AdminLayout';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { CatalogueLayout } from './layouts/CatalogueLayout';
import { LandingLayout } from './layouts/LandingLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { RootLayout } from './layouts/RootLayout';
import { NotFoundPage } from './NotFoundPage';
import { ProfileLayout } from './layouts/ProfileLayout';
import { RouteErrorPage } from './RouteErrorPage';

/** Every page is a separate chunk, loaded when its route is first visited. */
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <FullPageLoader />,
    children: [
      {
        element: <LandingLayout />,
        children: [
          {
            index: true,
            lazy: () =>
              import('@/features/landing/LandingPage').then((m) => ({
                Component: m.LandingPage,
              })),
          },
        ],
      },
      {
        element: <CatalogueLayout />,
        children: [
          {
            path: 'courses',
            lazy: () =>
              import('@/features/courses/pages/CoursesPage').then((m) => ({
                Component: m.CoursesPage,
              })),
          },
          {
            path: 'courses/:slug',
            lazy: () =>
              import('@/features/courses/pages/CourseDetailsPage').then((m) => ({
                Component: m.CourseDetailsPage,
              })),
          },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestRoute />,
            children: [
              {
                path: 'login',
                lazy: () =>
                  import('@/features/auth/pages/LoginPage').then((m) => ({
                    Component: m.LoginPage,
                  })),
              },
              {
                path: 'register',
                lazy: () =>
                  import('@/features/auth/pages/RegisterPage').then((m) => ({
                    Component: m.RegisterPage,
                  })),
              },
            ],
          },
        ],
      },
      {
        element: <PublicLayout />,
        children: [{ path: '*', element: <NotFoundPage /> }],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                // Paying is for learners: an admin can see any booking, but cannot pay one.
                element: <LearnerRoute />,
                children: [
                  {
                    path: 'checkout/:bookingId',
                    lazy: () =>
                      import('@/features/payments/pages/CheckoutPage').then((m) => ({
                        Component: m.CheckoutPage,
                      })),
                  },
                ],
              },
              // The old addresses still work, so bookmarks and emails keep landing somewhere.
              { path: 'bookings', element: <RedirectKeepingSearch to="/profile/courses" /> },
              { path: 'payments', element: <RedirectKeepingSearch to="/profile/payments" /> },
            ],
          },
          {
            element: <CatalogueLayout />,
            children: [
              {
                path: 'learn/:slug',
                lazy: () =>
                  import('@/features/courses/pages/WatchCoursePage').then((m) => ({
                    Component: m.WatchCoursePage,
                  })),
              },
            ],
          },
          {
            path: 'profile',
            element: <LearnerRoute />,
            children: [
              {
                element: <ProfileLayout />,
                children: [
                  {
                    index: true,
                    lazy: () =>
                      import('@/features/dashboard/pages/DashboardPage').then((m) => ({
                        Component: m.DashboardPage,
                      })),
                  },
                  {
                    path: 'courses',
                    lazy: () =>
                      import('@/features/bookings/pages/MyBookingsPage').then((m) => ({
                        Component: m.MyBookingsPage,
                      })),
                  },
                  {
                    path: 'payments',
                    lazy: () =>
                      import('@/features/payments/pages/PaymentHistoryPage').then((m) => ({
                        Component: m.PaymentHistoryPage,
                      })),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: 'admin',
        element: <AdminRoute />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="courses" replace /> },
              {
                path: 'courses',
                lazy: () =>
                  import('@/features/admin/courses/pages/AdminCoursesPage').then((m) => ({
                    Component: m.AdminCoursesPage,
                  })),
              },
              {
                path: 'courses/new',
                lazy: () =>
                  import('@/features/admin/courses/pages/AdminCourseCreatePage').then((m) => ({
                    Component: m.AdminCourseCreatePage,
                  })),
              },
              {
                path: 'courses/:id/edit',
                lazy: () =>
                  import('@/features/admin/courses/pages/AdminCourseEditPage').then((m) => ({
                    Component: m.AdminCourseEditPage,
                  })),
              },
              {
                path: 'bookings',
                lazy: () =>
                  import('@/features/admin/bookings/AdminBookingsPage').then((m) => ({
                    Component: m.AdminBookingsPage,
                  })),
              },
              {
                path: 'payments',
                lazy: () =>
                  import('@/features/admin/payments/AdminPaymentsPage').then((m) => ({
                    Component: m.AdminPaymentsPage,
                  })),
              },
            ],
          },
        ],
      },
    ],
  },
]);
