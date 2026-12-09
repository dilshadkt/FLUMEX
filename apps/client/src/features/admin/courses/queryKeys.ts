import type { AdminCourseListQuery } from '@app/shared';

export const adminCourseKeys = {
  all: ['admin', 'courses'] as const,
  lists: () => [...adminCourseKeys.all, 'list'] as const,
  list: (query: AdminCourseListQuery) => [...adminCourseKeys.lists(), query] as const,
  detail: (id: string) => [...adminCourseKeys.all, 'detail', id] as const,
};
