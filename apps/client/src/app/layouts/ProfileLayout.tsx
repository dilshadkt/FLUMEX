import { BookOpen, Compass, CreditCard, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '@/features/auth/hooks';
import { cn } from '@/lib/cn';
import { SkyPage } from './SkyPage';

interface SidebarItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match this path exactly, so "My courses" is not also lit up on /profile/payments. */
  end?: boolean;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { to: '/profile', label: 'My courses', icon: BookOpen, end: true },
  { to: '/profile/payments', label: 'Payments', icon: CreditCard },
  { to: '/courses', label: 'Browse new courses', icon: Compass },
];

/** The signed-in user's area: a sidebar (My courses by default) beside the page content. */
export function ProfileLayout() {
  const { user } = useAuth();

  return (
    <SkyPage>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Account" className="lg:sticky lg:top-24 lg:self-start">
          {user ? (
            <div className="flex items-center gap-3 rounded-2xl bg-sky-wash/70 p-3">
              <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-ink font-display text-lg font-semibold text-white"
              >
                {user.name.trim().charAt(0).toUpperCase() || '?'}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium text-ink">{user.name}</p>
                <p className="truncate text-sm text-slate-500">{user.email}</p>
              </div>
            </div>
          ) : null}

          <nav
            aria-label="Account sections"
            className="mt-4 flex gap-2 overflow-x-auto lg:flex-col"
          >
            {SIDEBAR_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-[0.95rem] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    isActive
                      ? 'bg-ink text-white shadow-cta'
                      : 'text-slate-600 hover:bg-sky-wash hover:text-ink',
                  )
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </SkyPage>
  );
}
