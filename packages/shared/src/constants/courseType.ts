export const COURSE_TYPE = {
  COURSE: 'course',
  WORKSHOP: 'workshop',
} as const;

export type CourseType = (typeof COURSE_TYPE)[keyof typeof COURSE_TYPE];

export const COURSE_TYPES = [COURSE_TYPE.COURSE, COURSE_TYPE.WORKSHOP] as const;
