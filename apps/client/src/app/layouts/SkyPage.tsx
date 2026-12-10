import type { ReactNode } from 'react';
import { Clouds } from '@/features/landing/components/Clouds';
import { Backdrop } from '@/features/landing/components/Photo';
import { cn } from '@/lib/cn';
import { SiteFooter } from './PublicLayout';
import { SiteHeader } from './SiteHeader';

/**
 * The home page's sky, pinned to the window so it stays put while the page scrolls. Its parent
 * needs `isolate`, so the negative z-index keeps it behind the content but above the parent's
 * own background.
 */
export function SkyBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash"
    >
      <Backdrop slot="sky-hero" eager fallback={<Clouds layout="hero" />} />
    </div>
  );
}

interface SkyPageProps {
  children: ReactNode;
  /** Extra classes for the white panel. */
  panelClassName?: string;
  /** A wider panel, for dashboards with several columns of cards. */
  wide?: boolean;
}

/** The sky with a white panel floating on it, as on the log in page. */
export function SkyPage({ children, panelClassName, wide = false }: SkyPageProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-sky-wash">
      <SkyBackdrop />
      <SiteHeader wide={wide} />
      <main
        id="main"
        className={cn(
          'relative mx-auto mt-6 mb-12 w-full flex-1 px-3 sm:px-6',
          wide ? 'max-w-[96rem]' : 'max-w-6xl',
        )}
      >
        <div
          className={cn(
            'rounded-[2rem] bg-white p-4 shadow-float ring-1 ring-white sm:p-8',
            panelClassName,
          )}
        >
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
