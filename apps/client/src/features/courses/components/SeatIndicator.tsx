import type { CourseDto } from '@app/shared';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { pluralize } from '@/lib/format';
import { seatLevel } from '../rules';

/** Seats left, with a text label so the state never relies on colour alone. */
export function SeatIndicator({
  course,
}: {
  course: Pick<CourseDto, 'seatsAvailable' | 'capacity'>;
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
      {level === 'low'
        ? `Only ${pluralize(course.seatsAvailable, 'seat')} left`
        : `${course.seatsAvailable} of ${course.capacity} seats left`}
    </span>
  );
}
