import type { CourseDto } from '@app/shared';
import { pickFor, type ArtName } from './art';
import type { AvatarId, SlotName } from './slots';

interface TopicImage {
  pattern: RegExp;
  slot: SlotName;
  art: ArtName;
}

/** First match wins, so the more specific topics come first. */
const TOPIC_IMAGES: TopicImage[] = [
  { pattern: /machine learning|\bai\b|automation/i, slot: 'course-ai', art: 'robot' },
  { pattern: /data|visuali[sz]|analytics|d3/i, slot: 'course-data', art: 'chart' },
  { pattern: /system|architecture|masterclass/i, slot: 'course-systems', art: 'bar-chart' },
  { pattern: /design|ux|ui\b|writing/i, slot: 'course-design', art: 'palette' },
  { pattern: /security|api|node|git|devops|deploy/i, slot: 'course-backend', art: 'bolt' },
  { pattern: /react|typescript|javascript|web|css|html/i, slot: 'course-web', art: 'laptop' },
];

export const AVATAR_IDS: readonly AvatarId[] = [1, 2, 3, 4, 5, 6];

export function imageForCourse(course: Pick<CourseDto, 'title' | 'slug'>): {
  slot: SlotName;
  art: ArtName;
} {
  const match = TOPIC_IMAGES.find(({ pattern }) => pattern.test(course.title));
  if (match) return match;
  return {
    slot: 'course-web',
    art: pickFor(course.slug, ['books', 'bulb', 'brain', 'grad-cap'] as const),
  };
}
