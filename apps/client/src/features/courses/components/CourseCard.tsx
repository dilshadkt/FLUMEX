import type { CourseDto } from '@app/shared';
import { CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { hasStarted } from '../rules';
import { CourseThumbnail } from './CourseThumbnail';
import { CourseTypeBadge } from './CourseTypeBadge';
import { SeatIndicator } from './SeatIndicator';

export function CourseCard({ course }: { course: CourseDto }) {
  const now = useNow(60_000);
  return (
    <article className="group relative flex flex-col rounded-[1.75rem] bg-white p-2.5 shadow-float ring-1 ring-slate-900/5 transition-transform focus-within:ring-2 focus-within:ring-ink hover:-translate-y-1">
      <CourseThumbnail course={course} className="aspect-[16/9] rounded-[1.25rem]" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <CourseTypeBadge type={course.type} />
          <span className="text-base font-semibold text-slate-900">
            {formatMoney(course.price, course.currency)}
          </span>
        </div>
        <h2 className="font-display text-xl leading-snug font-semibold text-ink">
          {/* The stretched link makes the whole card clickable with one tab stop. */}
          <Link
            to={`/courses/${course.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none group-hover:underline"
          >
            {course.title}
          </Link>
        </h2>
        <ul className="space-y-1.5 text-sm text-slate-600">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            <time dateTime={course.startDate}>{formatDateTime(course.startDate)}</time>
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{course.location}</span>
          </li>
        </ul>
        <div className="mt-auto pt-2">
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
