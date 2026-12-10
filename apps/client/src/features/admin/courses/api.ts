import type {
  AdminCourseListQuery,
  AdminSettableCourseStatus,
  AdminCourseDto,
  CreateCourseInput,
  Paginated,
  UpdateCourseInput,
} from '@app/shared';
import { deleteData, getData, patchData, postData, toQueryParams } from '@/lib/apiClient';

export const adminCoursesApi = {
  list: (query: AdminCourseListQuery) =>
    getData<Paginated<AdminCourseDto>>('/admin/courses', { params: toQueryParams(query) }),
  get: (id: string) => getData<AdminCourseDto>(`/admin/courses/${id}`),
  create: (input: CreateCourseInput) => postData<AdminCourseDto>('/admin/courses', input),
  update: (id: string, input: UpdateCourseInput) =>
    patchData<AdminCourseDto>(`/admin/courses/${id}`, input),
  setStatus: (id: string, status: AdminSettableCourseStatus) =>
    patchData<AdminCourseDto>(`/admin/courses/${id}/status`, { status }),
  remove: (id: string) => deleteData<null>(`/admin/courses/${id}`),
};
