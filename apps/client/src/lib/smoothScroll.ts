const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

let cancelActive: (() => void) | undefined;

/**
 * Scrolls the window so `element` sits at the top (honouring its `scroll-margin-top`), easing in
 * and out over a time that grows with the distance. Native `behavior: 'smooth'` is a short linear
 * ramp that feels abrupt on long pages. Any wheel, touch or key input hands control back at once,
 * and people who prefer reduced motion get an instant jump.
 */
export function smoothScrollToElement(element: HTMLElement): void {
  cancelActive?.();

  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const target = Math.min(
    Math.max(element.getBoundingClientRect().top + window.scrollY - margin, 0),
    maxScroll,
  );
  const start = window.scrollY;
  const distance = target - start;

  if (Math.abs(distance) < 2) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, target);
    return;
  }

  const duration = Math.min(1500, Math.max(700, Math.abs(distance) * 0.45));
  const startedAt = performance.now();
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown'] as const) {
      window.removeEventListener(type, stop);
    }
    if (cancelActive === stop) cancelActive = undefined;
  };

  const step = (now: number) => {
    const progress = Math.min((now - startedAt) / duration, 1);
    window.scrollTo(0, start + distance * easeInOutCubic(progress));
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop();
  };

  for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown'] as const) {
    window.addEventListener(type, stop, { passive: true });
  }
  cancelActive = stop;
  frame = requestAnimationFrame(step);
}
