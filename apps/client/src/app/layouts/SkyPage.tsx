import type { ReactNode } from 'react';
import { Clouds } from '@/features/landing/components/Clouds';
import { Backdrop } from '@/features/landing/components/Photo';
import { SiteFooter } from './PublicLayout';
import { SiteHeader } from './SiteHeader';

/** The home page's sky with a white panel resting on it, for pages that are not the landing page. */
export function SkyPage({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-sky-wash">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[44rem] bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash"
      >
        <Backdrop slot="sky-hero" eager fallback={<Clouds layout="hero" />} />
      </div>
      <SiteHeader />
      <main id="main" className="relative mx-auto mt-6 mb-12 w-full max-w-6xl flex-1 px-3 sm:px-6">
        <div className="rounded-[2rem] bg-white p-4 shadow-float ring-1 ring-white sm:p-8">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
