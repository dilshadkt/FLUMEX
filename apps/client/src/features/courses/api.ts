import type { CourseDto, CourseListQuery, CourseVideoDto, Paginated } from '@app/shared';
import { getData, toQueryParams } from '@/lib/apiClient';

export const coursesApi = {
  /** Published courses only. */
  list: (query: CourseListQuery) =>
    getData<Paginated<CourseDto>>('/courses', { params: toQueryParams(query) }),
  get: (idOrSlug: string) => getData<CourseDto>(`/courses/${encodeURIComponent(idOrSlug)}`),
  /** A recorded course's video: for buyers (a confirmed booking) and admins only. */
  getVideo: (idOrSlug: string) =>
    getData<CourseVideoDto>(`/courses/${encodeURIComponent(idOrSlug)}/video`),
};
