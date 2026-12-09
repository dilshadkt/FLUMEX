import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { useToast } from '@/components/ui/Toast';
import { useAuth, useLogout } from '@/features/auth/hooks';
import { cn } from '@/lib/cn';
import { loginPathWithRedirect } from '@/lib/redirect';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

interface SiteHeaderProps {
  /**
   * Lets the page's first section run up behind the header (the landing hero's sky).
   * The negative margin equals the header's own height.
   */
  overlay?: boolean;
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-full px-3 py-2 text-[0.95rem] transition-colors',
    isActive ? 'font-semibold text-ink' : 'text-slate-500 hover:text-ink',
  );

/** The floating pill navigation used on every page. */
export function SiteHeader({ overlay = false }: SiteHeaderProps) {
  const { user, isAdmin } = useAuth();
  const logout = useLogout();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(location.pathname);

  // Close the mobile menu after navigating (state adjusted during render, not in an effect).
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
  }

  const items: NavItem[] = [
    { to: '/', label: 'Home', end: true },
    { to: '/courses', label: 'Courses' },
  ];
  if (user) {
    items.push({ to: '/bookings', label: 'My bookings' }, { to: '/payments', label: 'Payments' });
  }
  if (isAdmin) items.push({ to: '/admin', label: 'Admin' });

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        toast.success('You are logged out');
        void navigate('/', { replace: true });
      },
    });
  };

  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const loginPath = loginPathWithRedirect(location.pathname);

  return (
    <header className={cn('sticky top-0 z-30 px-3 pt-3 sm:px-6', overlay && '-mb-[4.75rem]')}>
      <div className="mx-auto max-w-6xl rounded-panel bg-white/95 shadow-float ring-1 ring-slate-900/5 backdrop-blur">
        <div className="flex h-16 items-center gap-4 pr-2.5 pl-5">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-2xl font-semibold text-ink"
          >
            <span className="grid size-8 place-items-center rounded-full bg-ink text-white">
              <GraduationCap className="size-[1.125rem]" aria-hidden="true" />
            </span>
            Flumex
          </Link>

          <nav
            aria-label="Main"
            className="hidden flex-1 items-center justify-center gap-1 md:flex"
          >
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <span className="max-w-40 truncate text-sm text-slate-500" title={user.email}>
                  <span className="sr-only">Signed in as </span>
                  {user.name}
                </span>
                <Button
                  variant="dark"
                  shape="pill"
                  onClick={handleLogout}
                  isLoading={logout.isPending}
                  leftIcon={<LogOut className="size-4" aria-hidden="true" />}
                >
                  Log out
                </Button>
              </>
            ) : isAuthPage ? null : (
              <>
                <Link to={loginPath} className="px-3 py-2 text-[0.95rem] text-ink hover:underline">
                  Login
                </Link>
                <ButtonLink to="/register" variant="dark" shape="pill">
                  Get started
                </ButtonLink>
              </>
            )}
          </div>

          <button
            type="button"
            className="ml-auto rounded-full p-2.5 text-ink hover:bg-slate-100 md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => {
              setMenuOpen((open) => !open);
            }}
          >
            {menuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {menuOpen ? (
          <div id="mobile-menu" className="border-t border-slate-100 px-4 pt-2 pb-4 md:hidden">
            <nav aria-label="Main" className="flex flex-col gap-1">
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-slate-600">{user.email}</span>
                  <Button
                    variant="dark"
                    shape="pill"
                    size="sm"
                    onClick={handleLogout}
                    isLoading={logout.isPending}
                  >
                    Log out
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <ButtonLink to={loginPath} variant="outline" shape="pill" fullWidth>
                    Login
                  </ButtonLink>
                  <ButtonLink to="/register" variant="dark" shape="pill" fullWidth>
                    Get started
                  </ButtonLink>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
