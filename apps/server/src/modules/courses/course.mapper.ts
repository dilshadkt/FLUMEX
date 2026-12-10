import {
  COURSE_TYPE,
  isRecordedType,
  type AdminCourseDto,
  type CourseDto,
  type CourseSummaryDto,
  type CourseVideoDto,
} from '@app/shared';
import type { Types } from 'mongoose';
import type { CourseDocumentLean } from './course.model';

/** Learners, for documents written before `enrolledCount` existed. */
function enrolledCount(course: CourseDocumentLean): number {
  if (typeof course.enrolledCount === 'number') return course.enrolledCount;
  if (course.type === COURSE_TYPE.WORKSHOP && course.capacity !== null) {
    return course.capacity - (course.seatsAvailable ?? course.capacity);
  }
  return 0;
}

/**
 * The public shape. A recorded course never shows a schedule or seats, even one stored
 * before recorded courses existed; its video link is left out (buyers get it separately).
 */
export function toCourseDto(course: CourseDocumentLean): CourseDto {
  const recorded = isRecordedType(course.type);
  return {
    id: course._id.toString(),
    title: course.title,
    slug: course.slug,
    description: course.description,
    type: course.type,
    price: course.price,
    currency: course.currency,
    startDate: recorded ? null : (course.startDate?.toISOString() ?? null),
    endDate: recorded ? null : (course.endDate?.toISOString() ?? null),
    location: recorded ? null : (course.location ?? null),
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl ?? null,
    capacity: recorded ? null : (course.capacity ?? null),
    seatsAvailable: recorded ? null : (course.seatsAvailable ?? null),
    enrolledCount: enrolledCount(course),
    status: course.status,
    createdAt: course.createdAt.toISOString(),
    updatedAt: course.updatedAt.toISOString(),
  };
}

export function toAdminCourseDto(course: CourseDocumentLean): AdminCourseDto {
  return {
    ...toCourseDto(course),
    videoUrl: isRecordedType(course.type) ? (course.videoUrl ?? null) : null,
  };
}

export function toCourseVideoDto(course: CourseDocumentLean): CourseVideoDto {
  return {
    id: course._id.toString(),
    title: course.title,
    slug: course.slug,
    description: course.description,
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl ?? null,
    videoUrl: course.videoUrl ?? null,
  };
}

/** Fields loaded when a course is populated into a booking. */
export const COURSE_SUMMARY_FIELDS =
  'title slug type startDate endDate location instructor thumbnailUrl';

export type CourseSummarySource = Pick<
  CourseDocumentLean,
  'title' | 'slug' | 'type' | 'startDate' | 'endDate' | 'location' | 'instructor' | 'thumbnailUrl'
> & { _id: Types.ObjectId };

export function toCourseSummaryDto(course: CourseSummarySource): CourseSummaryDto {
  const recorded = isRecordedType(course.type);
  return {
    id: course._id.toString(),
    title: course.title,
    slug: course.slug,
    type: course.type,
    startDate: recorded ? null : (course.startDate?.toISOString() ?? null),
    endDate: recorded ? null : (course.endDate?.toISOString() ?? null),
    location: recorded ? null : (course.location ?? null),
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl ?? null,
  };
}
