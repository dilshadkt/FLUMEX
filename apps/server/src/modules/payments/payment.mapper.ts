import type { AdminPaymentDto, PaymentDto } from '@app/shared';
import type { Types } from 'mongoose';
import type { CourseDocumentLean } from '../courses/course.model';
import { toUserSummaryDto, type UserSummarySource } from '../users/user.mapper';
import type { PaymentDocumentLean } from './payment.model';

/** Populate spec: the payment's booking, and that booking's course title and slug. */
export const PAYMENT_BOOKING_POPULATE = {
  path: 'booking',
  select: 'course',
  populate: { path: 'course', select: 'title slug' },
} as const;

interface PaymentBookingSource {
  _id: Types.ObjectId;
  course: Pick<CourseDocumentLean, '_id' | 'title' | 'slug'>;
}

type PaymentWithBooking = Omit<PaymentDocumentLean, 'booking' | 'user'> & {
  booking: PaymentBookingSource;
};
export type PopulatedPayment = PaymentWithBooking & { user: Types.ObjectId };
export type AdminPopulatedPayment = PaymentWithBooking & { user: UserSummarySource };

export function toPaymentDto(payment: PaymentWithBooking): PaymentDto {
  const { course } = payment.booking;
  return {
    id: payment._id.toString(),
    bookingId: payment.booking._id.toString(),
    course: { id: course._id.toString(), title: course.title, slug: course.slug },
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId ?? null,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    method: payment.method ?? null,
    errorCode: payment.errorCode ?? null,
    errorDescription: payment.errorDescription ?? null,
    verifiedVia: payment.verifiedVia ?? null,
    refundId: payment.refundId ?? null,
    createdAt: payment.createdAt.toISOString(),
    updatedAt: payment.updatedAt.toISOString(),
  };
}

export function toAdminPaymentDto(payment: AdminPopulatedPayment): AdminPaymentDto {
  return { ...toPaymentDto(payment), user: toUserSummaryDto(payment.user) };
}
