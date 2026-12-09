import type { CourseListQuery } from '@app/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { coursesApi } from './api';
import { courseKeys } from './queryKeys';

export function useCourses(query: CourseListQuery) {
  return useQuery({
    queryKey: courseKeys.list(query),
    queryFn: () => coursesApi.list(query),
    // Keep the previous page on screen while the next one loads (no flash of skeletons).
    placeholderData: keepPreviousData,
  });
}

export function useCourse(idOrSlug: string) {
  return useQuery({
    queryKey: courseKeys.detail(idOrSlug),
    queryFn: () => coursesApi.get(idOrSlug),
  });
}
