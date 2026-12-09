import { cn } from '@/lib/cn';

interface CloudPuff {
  left: string;
  top: string;
  width: string;
  height: string;
  opacity: number;
}

const LAYOUTS: Record<'hero' | 'band' | 'low', CloudPuff[]> = {
  hero: [
    { left: '-6%', top: '38%', width: '34%', height: '30%', opacity: 0.85 },
    { left: '4%', top: '55%', width: '26%', height: '22%', opacity: 0.7 },
    { left: '70%', top: '42%', width: '36%', height: '28%', opacity: 0.8 },
    { left: '60%', top: '20%', width: '18%', height: '12%', opacity: 0.45 },
    { left: '22%', top: '18%', width: '14%', height: '10%', opacity: 0.4 },
  ],
  band: [
    { left: '-8%', top: '10%', width: '30%', height: '40%', opacity: 0.7 },
    { left: '78%', top: '0%', width: '30%', height: '45%', opacity: 0.65 },
    { left: '30%', top: '55%', width: '40%', height: '40%', opacity: 0.5 },
  ],
  low: [
    { left: '-10%', top: '60%', width: '40%', height: '50%', opacity: 0.9 },
    { left: '75%', top: '55%', width: '40%', height: '55%', opacity: 0.85 },
  ],
};

/** Soft, blurred cloud puffs painted behind a section's content. */
export function Clouds({
  layout = 'hero',
  className,
}: {
  layout?: keyof typeof LAYOUTS;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      {LAYOUTS[layout].map((puff, index) => (
        <span
          key={index}
          className="absolute rounded-full bg-white blur-3xl"
          style={{
            left: puff.left,
            top: puff.top,
            width: puff.width,
            height: puff.height,
            opacity: puff.opacity,
          }}
        />
      ))}
    </div>
  );
}
