export const COURSE_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  UNPUBLISHED: 'unpublished',
} as const;

export type CourseStatus = (typeof COURSE_STATUS)[keyof typeof COURSE_STATUS];

export const COURSE_STATUSES = [
  COURSE_STATUS.DRAFT,
  COURSE_STATUS.PUBLISHED,
  COURSE_STATUS.UNPUBLISHED,
] as const;

/** Statuses an admin can switch a course to with `PATCH /admin/courses/:id/status`. */
export const ADMIN_SETTABLE_COURSE_STATUSES = [
  COURSE_STATUS.PUBLISHED,
  COURSE_STATUS.UNPUBLISHED,
] as const;

export type AdminSettableCourseStatus = (typeof ADMIN_SETTABLE_COURSE_STATUSES)[number];
