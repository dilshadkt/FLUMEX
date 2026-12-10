import {
  BookOpenText,
  CreditCard,
  ExternalLink,
  GraduationCap,
  LogOut,
  Menu,
  Ticket,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useToast } from '@/components/ui/Toast';
import { useAuth, useLogout } from '@/features/auth/hooks';
import { Photo } from '@/features/landing/components/Photo';
import { cn } from '@/lib/cn';
import { SkyBackdrop } from './SkyPage';

interface AdminNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV: AdminNavItem[] = [
  { to: '/admin/courses', label: 'Courses', icon: BookOpenText },
  { to: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
];

const navItemClass = (isActive: boolean) =>
  cn(
    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] transition-colors',
    isActive
      ? 'bg-ink font-medium text-white shadow-cta'
      : 'text-slate-600 hover:bg-sky-wash hover:text-ink',
  );

/** A greeting on a little sky, with the way back to the public site. */
function WelcomeCard({ name, onNavigate }: { name?: string; onNavigate?: () => void }) {
  return (
    <div className="shrink-0 overflow-hidden rounded-2xl bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash">
      <div className="p-4 pb-0">
        <p className="font-display text-lg leading-snug font-semibold break-words text-ink">
          Welcome back, {name}
        </p>
        <Link
          to="/"
          onClick={onNavigate}
          className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink shadow-card transition-colors hover:bg-ink hover:text-white"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          View the site
        </Link>
      </div>
      {/* The art is very wide, so it is cropped around the student. */}
      <Photo
        slot="hill-student"
        eager
        fallback={null}
        className="h-28 w-full object-cover object-[80%_bottom]"
      />
    </div>
  );
}

/** The sidebar: brand, the admin sections, a welcome card, and the signed-in user. */
function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const logout = useLogout();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        toast.success('You are logged out');
        void navigate('/', { replace: true });
      },
    });
  };

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link
        to="/admin/courses"
        onClick={onNavigate}
        className="flex items-center gap-2 px-2 pt-1 font-display text-2xl font-semibold text-ink"
      >
        <span className="grid size-8 place-items-center rounded-full bg-ink text-white">
          <GraduationCap className="size-[1.125rem]" aria-hidden="true" />
        </span>
        Flumex
      </Link>

      <nav aria-label="Admin" className="flex flex-col gap-1">
        <p className="mb-1 px-3.5 text-xs font-semibold tracking-wide text-slate-400 uppercase">
          Manage
        </p>
        {ADMIN_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) => navItemClass(isActive)}
          >
            <Icon className="size-[1.125rem]" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <WelcomeCard name={user?.name} onNavigate={onNavigate} />

        <div className="flex items-center gap-3 rounded-2xl bg-ink p-3 text-white shadow-cta">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 font-display text-lg uppercase"
          >
            {user?.name.charAt(0)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium" title={user?.email}>
              {user?.name}
            </span>
            <span className="block text-xs text-white/60">Admin</span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            aria-label="Log out"
            className="rounded-full p-2 text-white/70 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
          >
            <LogOut className="size-[1.125rem]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The admin area: a dashboard shell with a fixed sidebar instead of the public site header and
 * footer. Below `lg` the sidebar becomes a drawer opened from the top bar.
 */
export function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  // Whatever sits above the shell (the mock-mode banner) is subtracted from the sidebar height,
  // so the sidebar fits the first screen instead of running 2rem past the bottom.
  const [offsetTop, setOffsetTop] = useState(0);

  useEffect(() => {
    const measure = () => {
      if (shellRef.current) {
        setOffsetTop(shellRef.current.getBoundingClientRect().top + window.scrollY);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  return (
    <div
      ref={shellRef}
      data-admin-area
      className="relative isolate min-h-dvh bg-sky-wash lg:flex lg:items-start lg:gap-4 lg:p-4"
    >
      <SkyBackdrop />
      <aside
        aria-label="Admin navigation"
        style={{ height: `calc(100dvh - 2rem - ${offsetTop}px)` }}
        className="hidden w-64 shrink-0 overflow-y-auto rounded-[2rem] bg-white shadow-float ring-1 ring-white lg:sticky lg:top-4 lg:block"
      >
        <Sidebar />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 animate-fade-in bg-slate-900/40"
            onClick={() => {
              setDrawerOpen(false);
            }}
          />
          <aside
            id="admin-drawer"
            aria-label="Admin navigation"
            className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-slide-in-left overflow-y-auto bg-white shadow-overlay"
          >
            <button
              type="button"
              aria-label="Close menu"
              className="absolute top-4 right-3 rounded-full p-2 text-slate-500 hover:bg-slate-100"
              onClick={() => {
                setDrawerOpen(false);
              }}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <Sidebar
              onNavigate={() => {
                setDrawerOpen(false);
              }}
            />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Below lg: the floating pill bar of the public site, with the menu button. */}
        <div className="sticky top-0 z-30 px-3 pt-3 lg:hidden">
          <div className="flex h-14 items-center gap-2 rounded-full bg-white/95 pr-2 pl-1.5 shadow-float ring-1 ring-slate-900/5 backdrop-blur">
            <button
              type="button"
              className="rounded-full p-2.5 text-ink hover:bg-sky-wash"
              aria-expanded={drawerOpen}
              aria-controls="admin-drawer"
              aria-label="Open menu"
              onClick={() => {
                setDrawerOpen(true);
              }}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <span className="font-display text-xl font-semibold text-ink">Flumex admin</span>
            <Link
              to="/"
              aria-label="View the site"
              className="ml-auto rounded-full p-2.5 text-ink hover:bg-sky-wash"
            >
              <ExternalLink className="size-5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* The page sits on a white panel that is at least as tall as the sidebar. */}
        <div
          style={{ '--shell-offset': `${offsetTop}px` } as CSSProperties}
          className="m-3 mb-10 rounded-[2rem] bg-white p-2.5 shadow-float ring-1 ring-white lg:m-0 lg:min-h-[calc(100dvh-2rem-var(--shell-offset))]"
        >
          <main id="main" className="min-w-0 px-2 py-3 sm:px-4 sm:py-4">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
