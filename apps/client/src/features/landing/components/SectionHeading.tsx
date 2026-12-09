import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  id?: string;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  id,
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn('mx-auto max-w-4xl text-center', className)}>
      <p className="text-base text-slate-600">{eyebrow}</p>
      <h2
        id={id}
        className="mt-5 font-display text-4xl leading-[1.15] font-semibold tracking-tight text-ink sm:text-5xl"
      >
        {title}
      </h2>
      {description ? (
        <p className="mx-auto mt-5 max-w-xl text-[0.95rem] leading-relaxed text-slate-600">
          {description}
        </p>
      ) : null}
    </div>
  );
}
