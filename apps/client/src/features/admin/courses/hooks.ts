import type {
  AdminCourseListQuery,
  AdminSettableCourseStatus,
  AdminCourseDto,
  CreateCourseInput,
  Paginated,
  UpdateCourseInput,
} from '@app/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { courseKeys } from '@/features/courses/queryKeys';
import { adminCoursesApi } from './api';
import { adminCourseKeys } from './queryKeys';

export function useAdminCourses(query: AdminCourseListQuery) {
  return useQuery({
    queryKey: adminCourseKeys.list(query),
    queryFn: () => adminCoursesApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useAdminCourse(id: string) {
  return useQuery({
    queryKey: adminCourseKeys.detail(id),
    queryFn: () => adminCoursesApi.get(id),
  });
}

/** A course change affects the admin list, the public list and any open detail page. */
function syncCourseCaches(queryClient: QueryClient, course?: AdminCourseDto): void {
  if (course) {
    queryClient.setQueryData(adminCourseKeys.detail(course.id), course);
    // Show the saved row at once, so a button such as Publish flips before the list reloads.
    queryClient.setQueriesData<Paginated<AdminCourseDto>>(
      { queryKey: adminCourseKeys.lists() },
      (page) =>
        page && {
          ...page,
          items: page.items.map((item) => (item.id === course.id ? course : item)),
        },
    );
  }
  void queryClient.invalidateQueries({ queryKey: adminCourseKeys.lists() });
  void queryClient.invalidateQueries({ queryKey: courseKeys.all });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCourseInput) => adminCoursesApi.create(input),
    onSuccess: (course) => {
      syncCourseCaches(queryClient, course);
    },
  });
}

export function useUpdateCourse(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCourseInput) => adminCoursesApi.update(id, input),
    onSuccess: (course) => {
      syncCourseCaches(queryClient, course);
    },
  });
}

export function useSetCourseStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AdminSettableCourseStatus }) =>
      adminCoursesApi.setStatus(id, status),
    onSuccess: (course) => {
      syncCourseCaches(queryClient, course);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminCoursesApi.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: adminCourseKeys.detail(id) });
      syncCourseCaches(queryClient);
    },
  });
}
