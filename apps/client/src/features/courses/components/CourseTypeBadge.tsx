import { COURSE_TYPE, type CourseType } from '@app/shared';
import { BookOpen, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

export const COURSE_TYPE_LABEL: Record<CourseType, string> = {
  course: 'Course',
  workshop: 'Workshop',
};

export function CourseTypeBadge({ type }: { type: CourseType }) {
  const Icon = type === COURSE_TYPE.WORKSHOP ? Wrench : BookOpen;
  return (
    <Badge tone={type === COURSE_TYPE.WORKSHOP ? 'info' : 'brand'}>
      <Icon className="size-3.5" aria-hidden="true" />
      {COURSE_TYPE_LABEL[type]}
    </Badge>
  );
}
