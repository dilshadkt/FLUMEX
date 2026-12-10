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

/** The video of a course the user bought. A 403 means they have not (yet). */
export function useCourseVideo(idOrSlug: string) {
  return useQuery({
    queryKey: courseKeys.video(idOrSlug),
    queryFn: () => coursesApi.getVideo(idOrSlug),
  });
}

export function useCourse(idOrSlug: string) {
  return useQuery({
    queryKey: courseKeys.detail(idOrSlug),
    queryFn: () => coursesApi.get(idOrSlug),
  });
}
