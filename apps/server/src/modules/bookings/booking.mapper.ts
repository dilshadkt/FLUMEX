import type { AdminBookingDto, BookingDto } from '@app/shared';
import type { Types } from 'mongoose';
import { toCourseSummaryDto, type CourseSummarySource } from '../courses/course.mapper';
import { toUserSummaryDto, type UserSummarySource } from '../users/user.mapper';
import type { BookingDocumentLean } from './booking.model';

type BookingWithCourse = Omit<BookingDocumentLean, 'course' | 'user'> & {
  course: CourseSummarySource;
};
export type PopulatedBooking = BookingWithCourse & { user: Types.ObjectId };
export type AdminPopulatedBooking = BookingWithCourse & { user: UserSummarySource };

export function toBookingDto(booking: BookingWithCourse): BookingDto {
  return {
    id: booking._id.toString(),
    course: toCourseSummaryDto(booking.course),
    status: booking.status,
    amount: booking.amount,
    currency: booking.currency,
    expiresAt: booking.expiresAt.toISOString(),
    razorpayOrderId: booking.razorpayOrderId ?? null,
    paymentAttempts: booking.paymentAttempts,
    confirmedAt: booking.confirmedAt?.toISOString() ?? null,
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    statusHistory: booking.statusHistory.map((change) => ({
      from: change.from ?? null,
      to: change.to,
      at: change.at.toISOString(),
      reason: change.reason,
      source: change.source,
    })),
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}

export function toAdminBookingDto(booking: AdminPopulatedBooking): AdminBookingDto {
  return { ...toBookingDto(booking), user: toUserSummaryDto(booking.user) };
}
