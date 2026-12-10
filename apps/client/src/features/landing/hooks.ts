import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { smoothScrollToElement } from '@/lib/smoothScroll';
import { LANDING_SECTIONS, type LandingSectionId } from './sectionLinks';

/**
 * Scrolls to the section named by the URL hash, on arrival and on every header or footer click.
 * Keyed on `location.key` so clicking the link for the section you are already on still scrolls.
 */
export function useScrollToHash(): void {
  const { hash, key } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target) smoothScrollToElement(target);
  }, [hash, key]);
}

/**
 * Which home page section is under the middle of the viewport. It keeps the last one while you
 * scroll through sections that have no link of their own.
 */
export function useActiveSection(enabled: boolean): LandingSectionId | undefined {
  const [active, setActive] = useState<LandingSectionId>();

  useEffect(() => {
    if (!enabled) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id as LandingSectionId);
        }
      },
      // A thin band just above the middle of the screen decides which section is current.
      { rootMargin: '-40% 0px -55% 0px' },
    );

    // The sections load with the page; look again until they exist.
    const watch = () => {
      for (const { id } of LANDING_SECTIONS) {
        const element = document.getElementById(id);
        if (element) observer.observe(element);
      }
    };
    watch();
    const retry = window.setTimeout(watch, 500);

    return () => {
      window.clearTimeout(retry);
      observer.disconnect();
    };
  }, [enabled]);

  return enabled ? active : undefined;
}
