import { Compass } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { useAuth } from '@/features/auth/hooks';
import { Photo } from '@/features/landing/components/Photo';
import { cn } from '@/lib/cn';
import { SkyPage } from './SkyPage';

const SECTIONS = [
  // `end`: "Dashboard" must not stay lit up on the pages nested under /profile.
  { to: '/profile', label: 'Dashboard', end: true },
  { to: '/profile/courses', label: 'My courses', end: false },
  { to: '/profile/payments', label: 'Payments', end: false },
];

/**
 * The signed-in learning area, styled like the log in card: a white panel on the sky, with a
 * sky-coloured banner at its top, section tabs below it, then the page.
 */
export function ProfileLayout() {
  const { user } = useAuth();

  return (
    <SkyPage wide panelClassName="p-2.5 sm:p-2.5">
      <div className="grid overflow-hidden rounded-[1.5rem] bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="p-6 sm:p-9">
          <p className="font-display text-3xl leading-tight font-semibold tracking-tight text-ink sm:text-4xl">
            My learning
          </p>
          {user ? (
            <p className="mt-1 truncate text-slate-600">
              {user.name} · {user.email}
            </p>
          ) : null}
          <ButtonLink to="/courses" variant="dark" shape="pill" className="mt-6">
            <Compass className="size-4" aria-hidden="true" />
            Browse new courses
          </ButtonLink>
        </div>
        {/* The art is very wide, so it is cropped around the student. */}
        <Photo
          slot="hill-student"
          eager
          fallback={null}
          className="hidden h-56 w-full self-end object-cover object-[80%_bottom] lg:block"
        />
      </div>

      <div className="px-2 pt-6 pb-4 sm:px-6 sm:pb-6">
        <nav aria-label="Account sections" className="flex gap-2 overflow-x-auto pb-1">
          {SECTIONS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'shrink-0 rounded-full px-5 py-2.5 text-[0.95rem] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                  isActive
                    ? 'bg-ink text-white shadow-cta'
                    : 'bg-sky-wash text-slate-600 hover:bg-sky-soft hover:text-ink',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-8">
          <Outlet />
        </div>
      </div>
    </SkyPage>
  );
}
