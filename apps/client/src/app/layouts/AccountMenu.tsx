import { BookOpen, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { cn } from '@/lib/cn';

export interface AccountLink {
  to: string;
  label: string;
  icon: typeof BookOpen;
}

/**
 * Where a signed-in user goes from the header. Learners get their own area (payments live
 * inside it); admins do not book seats, so they only get the admin area.
 */
export function accountLinks(isAdmin: boolean): AccountLink[] {
  if (isAdmin) return [{ to: '/admin', label: 'Admin dashboard', icon: ShieldCheck }];
  return [
    { to: '/profile', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/profile/courses', label: 'My courses', icon: BookOpen },
  ];
}

interface AccountMenuProps {
  name: string;
  email: string;
  isAdmin: boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
}

const itemClass =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[0.95rem] text-ink transition-colors hover:bg-sky-wash focus-visible:bg-sky-wash focus-visible:outline-none';

/** The profile button in the header and the menu it opens. */
export function AccountMenu({ name, email, isAdmin, onLogout, isLoggingOut }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const location = useLocation();
  const [lastKey, setLastKey] = useState(location.key);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  // Close after navigating (state adjusted during render, not in an effect).
  if (lastKey !== location.key) {
    setLastKey(location.key);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const items = rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    items?.[0]?.focus();

    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const index = items.findIndex((item) => item === document.activeElement);
    const move = (to: number) => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(items.length - 1);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Account menu, signed in as ${name}`}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className={cn(
          'grid size-10 place-items-center rounded-full bg-ink font-display text-lg font-semibold text-white shadow-cta transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
          open && 'ring-4 ring-sky-soft',
        )}
      >
        {initial}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          tabIndex={-1}
          onKeyDown={handleMenuKeyDown}
          className="absolute top-full right-0 z-40 mt-3 w-64 rounded-2xl bg-white p-2 shadow-float ring-1 ring-slate-900/5"
        >
          <div className="px-3 py-2.5">
            <p className="truncate font-medium text-ink">{name}</p>
            <p className="truncate text-sm text-slate-500">{email}</p>
          </div>
          <div className="my-1 border-t border-slate-100" />
          {accountLinks(isAdmin).map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} role="menuitem" className={itemClass}>
              <Icon className="size-4 text-slate-500" aria-hidden="true" />
              {label}
            </Link>
          ))}
          <div className="my-1 border-t border-slate-100" />
          <button
            type="button"
            role="menuitem"
            disabled={isLoggingOut}
            onClick={onLogout}
            className={cn(itemClass, 'disabled:opacity-60')}
          >
            <LogOut className="size-4 text-slate-500" aria-hidden="true" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
