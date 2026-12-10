import type { CourseDto } from '@app/shared';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { pluralize } from '@/lib/format';
import { seatLevel } from '../rules';

/**
 * Seats left for a live workshop, or learners so far for a recorded course (which has no
 * seat limit). Always a text label, so the state never relies on colour alone.
 */
export function SeatIndicator({
  course,
}: {
  course: Pick<CourseDto, 'seatsAvailable' | 'capacity' | 'enrolledCount'>;
}) {
  const level = seatLevel(course);
  if (level === 'sold_out') return <Badge tone="danger">Sold out</Badge>;
  return (
    <span
      className={
        level === 'low'
          ? 'inline-flex items-center gap-1.5 text-sm font-medium text-warning-700'
          : 'inline-flex items-center gap-1.5 text-sm text-slate-600'
      }
    >
      <Users className="size-4" aria-hidden="true" />
      {seatLabel(course, level)}
    </span>
  );
}

function seatLabel(
  course: Pick<CourseDto, 'seatsAvailable' | 'capacity' | 'enrolledCount'>,
  level: ReturnType<typeof seatLevel>,
): string {
  if (level === 'unlimited') {
    return course.enrolledCount > 0
      ? `${pluralize(course.enrolledCount, 'learner')} enrolled`
      : 'New · be the first to enroll';
  }
  const left = course.seatsAvailable ?? 0;
  return level === 'low'
    ? `Only ${pluralize(left, 'seat')} left`
    : `${left} of ${course.capacity ?? left} seats left`;
}
