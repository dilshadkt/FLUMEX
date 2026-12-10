import {
  BOOKING_STATUS,
  ERROR_CODE,
  isSeatHoldingStatus,
  type BookingStatus,
  type BookingTransitionSource,
} from '@app/shared';
import type { ClientSession, Types } from 'mongoose';
import { AppError } from '../../utils/AppError';
import { CourseModel } from '../courses/course.model';
import { HAS_FREE_SEAT, HAS_TAKEN_SEAT, RELEASE_SEAT, TAKE_SEAT } from '../courses/course.seats';
import { BookingModel, type BookingRecord } from './booking.model';

/**
 * The only allowed booking transitions, as `to ← from[]`. Anything not listed is a bug.
 * Late captures (expired/cancelled/failed → confirmed) re-take a seat.
 */
const ALLOWED_FROM: Record<BookingStatus, readonly BookingStatus[]> = {
  [BOOKING_STATUS.PENDING]: [],
  [BOOKING_STATUS.CONFIRMED]: [
    BOOKING_STATUS.PENDING,
    BOOKING_STATUS.EXPIRED,
    BOOKING_STATUS.CANCELLED,
    BOOKING_STATUS.FAILED,
  ],
  [BOOKING_STATUS.CANCELLED]: [BOOKING_STATUS.PENDING],
  [BOOKING_STATUS.EXPIRED]: [BOOKING_STATUS.PENDING],
  [BOOKING_STATUS.FAILED]: [
    BOOKING_STATUS.PENDING,
    BOOKING_STATUS.EXPIRED,
    BOOKING_STATUS.CANCELLED,
  ],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_FROM[to].includes(from);
}

const SEAT_EFFECT = { TAKE: -1, NONE: 0, RELEASE: 1 } as const;
type SeatEffect = (typeof SEAT_EFFECT)[keyof typeof SEAT_EFFECT];

/** Leaving a seat-holding status gives the seat back; entering one takes a seat. */
export function seatEffect(from: BookingStatus, to: BookingStatus): SeatEffect {
  const held = isSeatHoldingStatus(from);
  const holds = isSeatHoldingStatus(to);
  if (held && !holds) return SEAT_EFFECT.RELEASE;
  if (!held && holds) return SEAT_EFFECT.TAKE;
  return SEAT_EFFECT.NONE;
}

/**
 * Takes one seat if one is free, regardless of course status (used for late captures). A
 * recorded course always has room; it only counts the learner.
 */
async function takeSeat(courseId: Types.ObjectId, session: ClientSession): Promise<void> {
  const result = await CourseModel.updateOne({ _id: courseId, ...HAS_FREE_SEAT }, TAKE_SEAT, {
    session,
    updatePipeline: true,
  });
  if (result.modifiedCount === 0) throw new AppError(ERROR_CODE.SEATS_UNAVAILABLE, 'No seats left');
}

/** Gives one seat back. The guard keeps `seatsAvailable ≤ capacity` even if data was off. */
async function releaseSeat(courseId: Types.ObjectId, session: ClientSession): Promise<void> {
  const result = await CourseModel.updateOne({ _id: courseId, ...HAS_TAKEN_SEAT }, RELEASE_SEAT, {
    session,
    updatePipeline: true,
  });
  if (result.modifiedCount === 0) {
    throw new Error(`Seat counter of course ${courseId.toString()} is already at capacity`);
  }
}

export interface TransitionInput {
  bookingId: Types.ObjectId;
  /** The status the caller saw. The update applies only if the booking is still in it. */
  from: BookingStatus;
  to: BookingStatus;
  reason: string;
  source: BookingTransitionSource;
  at: Date;
  /** Required: a seat change must commit or roll back with the status change. */
  session: ClientSession;
  /** Extra fields written in the same update (for example a payment attempt counter). */
  set?: Partial<Pick<BookingRecord, 'paymentAttempts'>>;
}

/**
 * The one way a booking changes status. A conditional update moves it only if it is still
 * in `from`, sets `isActive` in the same write, appends to `statusHistory` and applies the
 * seat effect in the same transaction. If another process already moved it, this is a no-op
 * that returns `false`, which is what makes retries, duplicate webhooks and jobs safe.
 */
export async function transitionBooking(input: TransitionInput): Promise<boolean> {
  const { bookingId, from, to, reason, source, at, session } = input;
  if (!canTransition(from, to)) throw new Error(`Illegal booking transition ${from} → ${to}`);

  const updated = await BookingModel.findOneAndUpdate(
    { _id: bookingId, status: from },
    {
      $set: {
        ...input.set,
        status: to,
        isActive: isSeatHoldingStatus(to),
        ...(to === BOOKING_STATUS.CONFIRMED ? { confirmedAt: at } : {}),
        ...(to === BOOKING_STATUS.CANCELLED ? { cancelledAt: at } : {}),
      },
      $push: { statusHistory: { from, to, at, reason, source } },
    },
    { session, projection: { course: 1 } },
  ).lean();
  if (!updated) return false;

  const effect = seatEffect(from, to);
  if (effect === SEAT_EFFECT.TAKE) await takeSeat(updated.course, session);
  if (effect === SEAT_EFFECT.RELEASE) await releaseSeat(updated.course, session);
  return true;
}
