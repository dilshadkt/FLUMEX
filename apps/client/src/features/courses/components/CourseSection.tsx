import { ArrowRight } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export interface SectionLink {
  to: string;
  label: string;
}

interface CourseSectionProps {
  title: string;
  description?: string;
  link?: SectionLink;
  /** A smaller heading. */
  compact?: boolean;
  children: ReactNode;
}

/** A titled block of courses, with an optional "see more" link on the right. */
export function CourseSection({
  title,
  description,
  link,
  compact = false,
  children,
}: CourseSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id={headingId}
            className={cn(
              'font-display font-semibold text-ink',
              compact ? 'text-lg' : 'text-xl sm:text-2xl',
            )}
          >
            {title}
          </h2>
          {description ? (
            <p className={cn('text-slate-600', compact ? 'text-xs' : 'text-sm')}>{description}</p>
          ) : null}
        </div>
        {link ? (
          <Link
            to={link.to}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
          >
            {link.label}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
