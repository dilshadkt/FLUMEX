import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { useToast } from '@/components/ui/Toast';
import { useAuth, useLogout } from '@/features/auth/hooks';
import { useActiveSection } from '@/features/landing/hooks';
import { LANDING_SECTIONS, sectionPath } from '@/features/landing/sectionLinks';
import { cn } from '@/lib/cn';
import { loginPathWithRedirect } from '@/lib/redirect';
import { AccountMenu, accountLinks } from './AccountMenu';

interface NavItem {
  to: string;
  label: string;
  /** Set for the home page sections, which are highlighted by scroll position. */
  sectionId?: string;
}

interface SiteHeaderProps {
  /**
   * Lets the page's first section run up behind the header (the landing hero's sky).
   * The negative margin equals the header's own height.
   */
  overlay?: boolean;
  /** Matches a wide page panel (the profile area), so the bar and the panel line up. */
  wide?: boolean;
}

const navLinkClass = (isActive: boolean) =>
  cn(
    'rounded-full px-3 py-2 text-[0.95rem] transition-colors',
    isActive ? 'font-semibold text-ink' : 'text-slate-500 hover:text-ink',
  );

/** The floating pill navigation used on every page. */
export function SiteHeader({ overlay = false, wide = false }: SiteHeaderProps) {
  const { user, isAdmin } = useAuth();
  const logout = useLogout();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastKey, setLastKey] = useState(location.key);
  const onHomePage = location.pathname === '/';
  const activeSection = useActiveSection(onHomePage);

  // Close the mobile menu after navigating, including a jump to a section of the same page
  // (state adjusted during render, not in an effect).
  if (lastKey !== location.key) {
    setLastKey(location.key);
    setMenuOpen(false);
  }

  const items: NavItem[] = LANDING_SECTIONS.map(({ id, label }) => ({
    // Courses has a page of its own; the other links jump to a section of the home page.
    to: id === 'courses' ? '/courses' : sectionPath(id),
    label,
    sectionId: id,
  }));

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        toast.success('You are logged out');
        void navigate('/', { replace: true });
      },
    });
  };

  const isItemActive = (item: NavItem): boolean => {
    if (item.sectionId) {
      // The course pages belong to the Courses link too.
      if (item.sectionId === 'courses' && location.pathname.startsWith('/courses')) return true;
      return onHomePage && activeSection === item.sectionId;
    }
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const loginPath = loginPathWithRedirect(location.pathname);

  return (
    <header className={cn('sticky top-0 z-30 px-3 pt-3 sm:px-6', overlay && '-mb-[4.75rem]')}>
      <div
        className={cn(
          'mx-auto rounded-panel bg-white/95 shadow-float ring-1 ring-slate-900/5 backdrop-blur',
          wide ? 'max-w-[93rem]' : 'max-w-6xl',
        )}
      >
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
              <Link
                key={item.to}
                to={item.to}
                aria-current={isItemActive(item) ? 'true' : undefined}
                className={navLinkClass(isItemActive(item))}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {/* One click to a learner's courses, without opening the account menu. */}
                {isAdmin ? null : (
                  <Link
                    to="/profile/courses"
                    aria-current={location.pathname === '/profile/courses' ? 'page' : undefined}
                    className={navLinkClass(location.pathname === '/profile/courses')}
                  >
                    My courses
                  </Link>
                )}
                <AccountMenu
                  name={user.name}
                  email={user.email}
                  isAdmin={isAdmin}
                  onLogout={handleLogout}
                  isLoggingOut={logout.isPending}
                />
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
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isItemActive(item) ? 'true' : undefined}
                  className={navLinkClass(isItemActive(item))}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3">
              {user ? (
                <div className="space-y-1">
                  <p className="truncate px-3 pb-1 text-sm text-slate-500">
                    <span className="sr-only">Signed in as </span>
                    {user.name} · {user.email}
                  </p>
                  {accountLinks(isAdmin).map(({ to, label, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      className="flex items-center gap-3 rounded-full px-3 py-2 text-[0.95rem] text-ink hover:bg-slate-100"
                    >
                      <Icon className="size-4 text-slate-500" aria-hidden="true" />
                      {label}
                    </Link>
                  ))}
                  <Button
                    variant="dark"
                    shape="pill"
                    fullWidth
                    className="mt-2"
                    onClick={handleLogout}
                    isLoading={logout.isPending}
                    leftIcon={<LogOut className="size-4" aria-hidden="true" />}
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
