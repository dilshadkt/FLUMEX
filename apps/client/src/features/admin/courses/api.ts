import type {
  AdminCourseListQuery,
  AdminSettableCourseStatus,
  CourseDto,
  CreateCourseInput,
  Paginated,
  UpdateCourseInput,
} from '@app/shared';
import { deleteData, getData, patchData, postData, toQueryParams } from '@/lib/apiClient';

export const adminCoursesApi = {
  list: (query: AdminCourseListQuery) =>
    getData<Paginated<CourseDto>>('/admin/courses', { params: toQueryParams(query) }),
  get: (id: string) => getData<CourseDto>(`/admin/courses/${id}`),
  create: (input: CreateCourseInput) => postData<CourseDto>('/admin/courses', input),
  update: (id: string, input: UpdateCourseInput) =>
    patchData<CourseDto>(`/admin/courses/${id}`, input),
  setStatus: (id: string, status: AdminSettableCourseStatus) =>
    patchData<CourseDto>(`/admin/courses/${id}/status`, { status }),
  remove: (id: string) => deleteData<null>(`/admin/courses/${id}`),
};
