import type { CourseListQuery } from '@app/shared';

export const courseKeys = {
  all: ['courses'] as const,
  lists: () => [...courseKeys.all, 'list'] as const,
  list: (query: CourseListQuery) => [...courseKeys.lists(), query] as const,
  details: () => [...courseKeys.all, 'detail'] as const,
  detail: (idOrSlug: string) => [...courseKeys.details(), idOrSlug] as const,
  video: (idOrSlug: string) => [...courseKeys.all, 'video', idOrSlug] as const,
};
