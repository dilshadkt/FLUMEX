import type { CourseDto, CourseListQuery, Paginated } from '@app/shared';
import { getData, toQueryParams } from '@/lib/apiClient';

export const coursesApi = {
  /** Published courses only. */
  list: (query: CourseListQuery) =>
    getData<Paginated<CourseDto>>('/courses', { params: toQueryParams(query) }),
  get: (idOrSlug: string) => getData<CourseDto>(`/courses/${encodeURIComponent(idOrSlug)}`),
};
