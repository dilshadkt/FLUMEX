import type { BookingStatus, BookingTransitionSource } from '../constants/bookingStatus';
import type { Currency } from '../constants/limits';
import type { IsoDateString } from './api';
import type { CourseSummaryDto } from './course';
import type { UserSummaryDto } from './user';

export interface BookingStatusChangeDto {
  /** `null` for the creation entry. */
  from: BookingStatus | null;
  to: BookingStatus;
  at: IsoDateString;
  reason: string;
  source: BookingTransitionSource;
}

export interface BookingDto {
  id: string;
  course: CourseSummaryDto;
  status: BookingStatus;
  /** Price snapshot in paise, taken when the booking was created. */
  amount: number;
  currency: Currency;
  /** End of the seat hold while `pending`. */
  expiresAt: IsoDateString;
  razorpayOrderId: string | null;
  paymentAttempts: number;
  confirmedAt: IsoDateString | null;
  cancelledAt: IsoDateString | null;
  statusHistory: BookingStatusChangeDto[];
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface AdminBookingDto extends BookingDto {
  user: UserSummaryDto;
}
