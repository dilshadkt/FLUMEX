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
  startDate: IsoDateString;
  endDate: IsoDateString | null;
  location: string;
  instructor: string;
  thumbnailUrl: string | null;
  capacity: number;
  seatsAvailable: number;
  status: CourseStatus;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

/** The course as embedded in bookings and payments. */
export type CourseSummaryDto = Pick<
  CourseDto,
  'id' | 'title' | 'slug' | 'type' | 'startDate' | 'endDate' | 'location'
>;
