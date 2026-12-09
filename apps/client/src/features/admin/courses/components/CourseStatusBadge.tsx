import type { CourseStatus } from '@app/shared';
import { Badge, type BadgeTone } from '@/components/ui/Badge';

const META: Record<CourseStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  published: { label: 'Published', tone: 'success' },
  unpublished: { label: 'Unpublished', tone: 'warning' },
};

export const COURSE_STATUS_LABEL: Record<CourseStatus, string> = {
  draft: META.draft.label,
  published: META.published.label,
  unpublished: META.unpublished.label,
};

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={META[status].tone}>{META[status].label}</Badge>;
}
