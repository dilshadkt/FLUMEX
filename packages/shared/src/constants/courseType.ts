/**
 * `course`: a recorded video, watched on the platform any time after buying it; no date,
 * place or seat limit. `workshop`: a live session with a start time, a place and seats.
 */
export const COURSE_TYPE = {
  COURSE: 'course',
  WORKSHOP: 'workshop',
} as const;

export type CourseType = (typeof COURSE_TYPE)[keyof typeof COURSE_TYPE];

export const COURSE_TYPES = [COURSE_TYPE.COURSE, COURSE_TYPE.WORKSHOP] as const;

/** Recorded courses have a video instead of a schedule, and no seat limit. */
export function isRecordedType(type: CourseType): boolean {
  return type === COURSE_TYPE.COURSE;
}
