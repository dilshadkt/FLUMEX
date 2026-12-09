import { cn } from '@/lib/cn';

/** Hand-drawn looping arrow, as in the design. Flip it with `-scale-x-100`. */
export function CurlyArrow({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 90"
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-auto w-44', className)}
    >
      <path d="M6 74 C 40 30, 90 18, 112 30 C 136 44, 122 82, 102 70 C 82 58, 104 22, 140 26 C 170 30, 192 48, 206 70" />
      <path d="M182 68 L 207 72 L 210 46" />
    </svg>
  );
}

/** A long swooping arrow that curls once and points down, used beside the testimonials. */
export function SwoopArrow({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 200"
      fill="none"
      stroke="currentColor"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-auto w-56', className)}
    >
      <path d="M6 18 C 70 2, 140 4, 160 40 C 178 72, 120 96, 112 66 C 104 36, 170 30, 200 70 C 222 100, 226 140, 214 186" />
      <path d="M186 160 L 214 188 L 246 164" />
    </svg>
  );
}

/** Dotted loop trailing behind the paper plane. */
export function DottedTrail({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 70"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeDasharray="5 6"
      strokeLinecap="round"
      className={cn('h-auto w-36', className)}
    >
      <path d="M2 64 C 30 64, 40 40, 58 40 C 76 40, 72 62, 60 58 C 46 54, 64 24, 92 26 C 112 28, 122 16, 136 4" />
    </svg>
  );
}

/** A small flock of gliding birds. */
export function Birds({ className }: { className?: string }) {
  const birds = [
    [20, 30, 1],
    [70, 60, 0.8],
    [140, 20, 0.9],
    [210, 70, 0.7],
    [300, 40, 1],
    [360, 90, 0.8],
    [460, 30, 0.9],
    [540, 70, 0.7],
    [620, 15, 1],
  ] as const;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 680 120"
      fill="none"
      className={cn('h-auto w-full', className)}
    >
      {birds.map(([x, y, scale]) => (
        <path
          key={`${x}-${y}`}
          d="M0 8 Q 9 0 18 8 Q 27 0 36 8"
          transform={`translate(${x} ${y}) scale(${scale})`}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/** A folded paper plane. */
export function PaperPlane({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 52" className={cn('h-auto w-16', className)}>
      <path d="M2 18 L62 2 L40 50 L30 30 Z" fill="currentColor" />
      <path d="M30 30 L62 2 L22 26 Z" fill="white" fillOpacity="0.45" />
      <path d="M30 30 L28 44 L36 36 Z" fill="currentColor" fillOpacity="0.7" />
    </svg>
  );
}
