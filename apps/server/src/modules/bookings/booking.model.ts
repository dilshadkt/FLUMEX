import {
  BOOKING_STATUSES,
  BOOKING_TRANSITION_SOURCE,
  CURRENCIES,
  type BookingStatus,
  type BookingTransitionSource,
  type Currency,
} from '@app/shared';
import { model, Schema, type Types } from 'mongoose';

export interface BookingStatusChange {
  /** `null` for the creation entry. */
  from: BookingStatus | null;
  to: BookingStatus;
  at: Date;
  reason: string;
  source: BookingTransitionSource;
}

export interface BookingRecord {
  user: Types.ObjectId;
  course: Types.ObjectId;
  status: BookingStatus;
  /** Price snapshot in paise taken at booking time; later price edits never change it. */
  amount: number;
  currency: Currency;
  /** True exactly while the status holds a seat (pending, confirmed); set with the status. */
  isActive: boolean;
  expiresAt: Date;
  /** Absent until the first order is created (the unique index is partial on its existence). */
  razorpayOrderId?: string;
  paymentAttempts: number;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  statusHistory: BookingStatusChange[];
  createdAt: Date;
  updatedAt: Date;
}

export type BookingDocumentLean = BookingRecord & { _id: Types.ObjectId };

const statusChangeSchema = new Schema<BookingStatusChange>(
  {
    from: { type: String, enum: [...BOOKING_STATUSES, null], default: null },
    to: { type: String, enum: BOOKING_STATUSES, required: true },
    at: { type: Date, required: true },
    reason: { type: String, required: true },
    source: { type: String, enum: Object.values(BOOKING_TRANSITION_SOURCE), required: true },
  },
  { _id: false },
);

const bookingSchema = new Schema<BookingRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: CURRENCIES, required: true },
    isActive: { type: Boolean, required: true },
    expiresAt: { type: Date, required: true },
    razorpayOrderId: { type: String },
    paymentAttempts: { type: Number, required: true, default: 0, min: 0 },
    confirmedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true },
);

/** At most one active booking per user and course, enforced by MongoDB even under races. */
export const ACTIVE_BOOKING_INDEX = 'one_active_booking_per_user_course';
bookingSchema.index(
  { user: 1, course: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, name: ACTIVE_BOOKING_INDEX },
);
bookingSchema.index({ status: 1, expiresAt: 1 });
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ course: 1 });
bookingSchema.index(
  { razorpayOrderId: 1 },
  { unique: true, partialFilterExpression: { razorpayOrderId: { $exists: true } } },
);

export const BookingModel = model<BookingRecord>('Booking', bookingSchema);
