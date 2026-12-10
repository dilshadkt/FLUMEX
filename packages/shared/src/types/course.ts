import type { CourseStatus } from '../constants/courseStatus';
import type { CourseType } from '../constants/courseType';
import type { Currency } from '../constants/limits';
import type { IsoDateString } from './api';

export interface CourseDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  type: CourseType;
  /** Integer paise. */
  price: number;
  currency: Currency;
  /** `null` for a recorded course, which can be watched any time. */
  startDate: IsoDateString | null;
  endDate: IsoDateString | null;
  /** `null` for a recorded course. */
  location: string | null;
  instructor: string;
  thumbnailUrl: string | null;
  /** Seat limit of a workshop; `null` for a recorded course, which has no limit. */
  capacity: number | null;
  /** `null` for a recorded course. */
  seatsAvailable: number | null;
  /** Learners holding a seat or enrolled (pending or confirmed bookings). */
  enrolledCount: number;
  status: CourseStatus;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

/** The course as admins see it: it also carries the video link, which buyers get separately. */
export interface AdminCourseDto extends CourseDto {
  videoUrl: string | null;
}

/** A recorded course's video, for a learner who bought it (or an admin). */
export interface CourseVideoDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  instructor: string;
  thumbnailUrl: string | null;
  /** `null` while the video has not been added yet. */
  videoUrl: string | null;
}

/** The course as embedded in bookings and payments. */
export type CourseSummaryDto = Pick<
  CourseDto,
  | 'id'
  | 'title'
  | 'slug'
  | 'type'
  | 'startDate'
  | 'endDate'
  | 'location'
  | 'instructor'
  | 'thumbnailUrl'
>;
