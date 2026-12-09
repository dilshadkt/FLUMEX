import { cn } from '@/lib/cn';

/** Circles (cx, cy, r) whose tops form the cloud-shaped edge; the baseline is y = 360. */
const BUMPS = [
  [90, 430, 185],
  [262, 384, 62],
  [392, 404, 112],
  [640, 424, 214],
  [1010, 440, 232],
  [1210, 410, 150],
] as const;

/** Cloud-shaped top edge for a coloured section: overlapping circles along a baseline. */
export function Scallops({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 200 1200 200"
      preserveAspectRatio="none"
      className={cn('block h-28 w-full fill-current sm:h-44 lg:h-52', className)}
    >
      {BUMPS.map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} />
      ))}
      <rect x="0" y="360" width="1200" height="40" />
    </svg>
  );
}
