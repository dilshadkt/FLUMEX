import { cn } from '@/lib/cn';

/** Petal positions on the hill, as percentages of its box. */
const PETALS = [
  [12, 62],
  [18, 48],
  [24, 70],
  [30, 40],
  [35, 58],
  [41, 33],
  [47, 52],
  [52, 28],
  [58, 45],
  [63, 64],
  [68, 36],
  [73, 55],
  [79, 44],
  [85, 66],
  [90, 52],
  [8, 78],
  [44, 74],
  [60, 80],
  [27, 84],
  [76, 78],
  [93, 74],
  [37, 88],
  [55, 92],
] as const;

/** A grassy hill drawn with layered gradients, scattered with tiny white petals. */
export function Hill({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none relative', className)}>
      <div
        className="absolute inset-x-[-15%] top-0 bottom-0 rounded-[50%_50%_0_0/100%_100%_0_0]"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 0%, var(--color-meadow-light) 0%, var(--color-meadow) 45%, var(--color-meadow-dark) 100%)',
          boxShadow: 'inset 0 18px 40px -10px oklch(95% 0.1 120 / 0.6)',
        }}
      />
      {/* Grass texture: fine diagonal strokes, faded towards the crest. */}
      <div
        className="absolute inset-x-[-15%] top-0 bottom-0 rounded-[50%_50%_0_0/100%_100%_0_0] opacity-30 mix-blend-multiply"
        style={{
          backgroundImage:
            'repeating-linear-gradient(100deg, transparent 0 3px, oklch(40% 0.12 140 / 0.5) 3px 4px), repeating-linear-gradient(75deg, transparent 0 5px, oklch(45% 0.12 135 / 0.4) 5px 6px)',
          maskImage: 'linear-gradient(to bottom, transparent, black 30%)',
        }}
      />
      {PETALS.map(([left, top]) => (
        <span
          key={`${left}-${top}`}
          className="absolute h-1.5 w-2.5 rounded-full bg-white/90"
          style={{ left: `${left}%`, top: `${top}%`, rotate: `${((left * 7) % 60) - 30}deg` }}
        />
      ))}
    </div>
  );
}
