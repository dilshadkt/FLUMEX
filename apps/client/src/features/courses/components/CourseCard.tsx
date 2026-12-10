import type { CourseDto } from '@app/shared';
import { CalendarDays, MapPin, PlayCircle, UserRound } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { hasStarted } from '../rules';
import { CourseThumbnail } from './CourseThumbnail';
import { CourseTypeBadge } from './CourseTypeBadge';
import { SeatIndicator } from './SeatIndicator';

interface CourseCardProps {
  course: CourseDto;
  /** Matches the page outline: `h3` when the cards sit under a section heading. */
  headingLevel?: 'h2' | 'h3';
  /** Smaller text and spacing, for grids of four or five columns. */
  compact?: boolean;
}

export function CourseCard({
  course,
  headingLevel: Heading = 'h2',
  compact = false,
}: CourseCardProps) {
  const now = useNow(60_000);
  return (
    <article
      className={cn(
        'group relative flex w-full flex-col bg-white shadow-float ring-1 ring-slate-900/5 transition-transform focus-within:ring-2 focus-within:ring-ink hover:-translate-y-1',
        compact ? 'rounded-[1.25rem] p-2' : 'rounded-[1.75rem] p-2.5',
      )}
    >
      <CourseThumbnail
        course={course}
        className={cn('aspect-[16/9]', compact ? 'rounded-[0.875rem]' : 'rounded-[1.25rem]')}
      />
      <div className={cn('flex flex-1 flex-col', compact ? 'gap-2 p-2' : 'gap-3 p-4')}>
        <div className="flex items-center justify-between gap-2">
          <CourseTypeBadge type={course.type} />
          <span className={cn('font-semibold text-slate-900', compact ? 'text-sm' : 'text-base')}>
            {formatMoney(course.price, course.currency)}
          </span>
        </div>
        <Heading
          className={cn(
            'font-display leading-snug font-semibold text-ink',
            compact ? 'text-[0.95rem]' : 'text-xl',
          )}
        >
          {/* The stretched link makes the whole card clickable with one tab stop. */}
          <Link
            to={`/courses/${course.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none group-hover:underline"
          >
            {course.title}
          </Link>
        </Heading>
        <ul className={cn('text-slate-600', compact ? 'space-y-1 text-xs' : 'space-y-1.5 text-sm')}>
          {course.startDate === null ? (
            <>
              <li className="flex items-center gap-2">
                <PlayCircle className="size-4 shrink-0" aria-hidden="true" />
                Recorded video · watch anytime
              </li>
              <li className="flex items-center gap-2">
                <UserRound className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{course.instructor}</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-2">
                <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                <time dateTime={course.startDate}>{formatDateTime(course.startDate)}</time>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{course.location}</span>
              </li>
            </>
          )}
        </ul>
        <div className={cn('mt-auto', compact ? 'pt-1 [&>span]:text-xs' : 'pt-2')}>
          {hasStarted(course, now) ? (
            <Badge tone="neutral">Booking closed · already started</Badge>
          ) : (
            <SeatIndicator course={course} />
          )}
        </div>
      </div>
    </article>
  );
}
