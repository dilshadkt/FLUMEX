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

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-control px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  );

export function SiteHeader() {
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

  const items: NavItem[] = [{ to: '/', label: 'Courses', end: true }];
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

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="grid size-8 place-items-center rounded-control bg-brand-600 text-white">
            <GraduationCap className="size-5" aria-hidden="true" />
          </span>
          Flumex
        </Link>

        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="text-sm text-slate-600">
                Signed in as <span className="font-medium text-slate-900">{user.name}</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                isLoading={logout.isPending}
                leftIcon={<LogOut className="size-4" aria-hidden="true" />}
              >
                Log out
              </Button>
            </>
          ) : isAuthPage ? null : (
            <>
              <ButtonLink to={loginPathWithRedirect(location.pathname)} variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Sign up
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="ml-auto rounded-control p-2 text-slate-600 hover:bg-slate-100 md:hidden"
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
        <div id="mobile-menu" className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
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
                  variant="secondary"
                  size="sm"
                  onClick={handleLogout}
                  isLoading={logout.isPending}
                >
                  Log out
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <ButtonLink
                  to={loginPathWithRedirect(location.pathname)}
                  variant="secondary"
                  size="sm"
                  fullWidth
                >
                  Log in
                </ButtonLink>
                <ButtonLink to="/register" size="sm" fullWidth>
                  Sign up
                </ButtonLink>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
