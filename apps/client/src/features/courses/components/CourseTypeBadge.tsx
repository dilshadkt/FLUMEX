import { COURSE_TYPE, type CourseType } from '@app/shared';
import { PlayCircle, Radio } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

/** A course is a recorded video; a workshop is a live session with a date and seats. */
export const COURSE_TYPE_LABEL: Record<CourseType, string> = {
  course: 'Recorded course',
  workshop: 'Live workshop',
};

/** The plain noun, for sentences such as "About this course". */
export const COURSE_TYPE_NOUN: Record<CourseType, string> = {
  course: 'course',
  workshop: 'workshop',
};

export function CourseTypeBadge({ type }: { type: CourseType }) {
  const Icon = type === COURSE_TYPE.WORKSHOP ? Radio : PlayCircle;
  return (
    <Badge tone={type === COURSE_TYPE.WORKSHOP ? 'info' : 'brand'}>
      <Icon className="size-3.5" aria-hidden="true" />
      {COURSE_TYPE_LABEL[type]}
    </Badge>
  );
}
