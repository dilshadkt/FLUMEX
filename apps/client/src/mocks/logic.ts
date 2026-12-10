import {
  BOOKING_STATUS,
  BOOKING_TRANSITION_SOURCE,
  COURSE_TYPE,
  isSeatHoldingStatus,
  PAYMENT_STATUS,
  type BookingStatus,
  type BookingTransitionSource,
  type PaymentVerifiedVia,
} from '@app/shared';
import { MOCK_CONFIG } from './config';
import { db, type MockBooking, type MockCourse, type MockPayment } from './db';
import { objectId, razorpayStyleId } from './ids';

/*
 * The same rules as the server's booking state machine (PROMPT section 6.2), in miniature.
 * Every status change goes through `transitionBooking`, which applies the seat effect.
 */

const ALLOWED_FROM: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: [],
  confirmed: ['pending', 'expired', 'cancelled', 'failed'],
  cancelled: ['pending'],
  expired: ['pending'],
  failed: ['pending', 'expired', 'cancelled'],
};

export function findCourse(courseId: string): MockCourse | undefined {
  return db.courses.find((course) => course.id === courseId);
}

/** Only a live workshop has a seat limit; a recorded course always has room. */
export function hasFreeSeat(course: MockCourse): boolean {
  return course.type !== COURSE_TYPE.WORKSHOP || (course.seatsAvailable ?? 0) > 0;
}

/** Counts the learner in, and for a workshop takes one of its seats. */
export function takeSeat(course: MockCourse): void {
  course.enrolledCount += 1;
  if (course.type === COURSE_TYPE.WORKSHOP && course.seatsAvailable !== null) {
    course.seatsAvailable -= 1;
  }
}

export function releaseSeat(course: MockCourse): void {
  course.enrolledCount = Math.max(0, course.enrolledCount - 1);
  if (course.type === COURSE_TYPE.WORKSHOP && course.seatsAvailable !== null) {
    course.seatsAvailable += 1;
  }
}

/**
 * Applies a transition if it is allowed from the current status; otherwise does nothing and
 * returns false (the server's conditional update: a repeat is a no-op, not an error).
 * Seat effect: leaving a seat-holding status releases a seat, entering one takes a seat.
 */
export function transitionBooking(
  booking: MockBooking,
  to: BookingStatus,
  reason: string,
  source: BookingTransitionSource,
): boolean {
  const from = booking.status;
  if (!ALLOWED_FROM[to].includes(from)) return false;

  const course = findCourse(booking.courseId);
  if (course) {
    if (isSeatHoldingStatus(from) && !isSeatHoldingStatus(to)) releaseSeat(course);
    if (!isSeatHoldingStatus(from) && isSeatHoldingStatus(to)) takeSeat(course);
  }

  const nowIso = new Date().toISOString();
  booking.status = to;
  booking.updatedAt = nowIso;
  if (to === BOOKING_STATUS.CONFIRMED) booking.confirmedAt = nowIso;
  if (to === BOOKING_STATUS.CANCELLED) booking.cancelledAt = nowIso;
  booking.statusHistory.push({ from, to, at: nowIso, reason, source });
  return true;
}

function upsertPayment(
  booking: MockBooking,
  paymentId: string,
  patch: Partial<MockPayment>,
): MockPayment {
  const nowIso = new Date().toISOString();
  let payment = db.payments.find((candidate) => candidate.razorpayPaymentId === paymentId);
  if (!payment) {
    payment = {
      id: objectId(),
      bookingId: booking.id,
      userId: booking.userId,
      razorpayOrderId: booking.razorpayOrderId ?? '',
      razorpayPaymentId: paymentId,
      amount: booking.amount,
      currency: booking.currency,
      status: PAYMENT_STATUS.CREATED,
      method: 'card',
      errorCode: null,
      errorDescription: null,
      verifiedVia: null,
      refundId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.payments.push(payment);
  }
  Object.assign(payment, patch, { updatedAt: nowIso });
  return payment;
}

export type ConfirmOutcome = 'confirmed' | 'already_confirmed' | 'refunded' | 'not_found';

/**
 * The one idempotent confirmation used by verify, the webhook and reconciliation. A captured
 * payment for a booking that already lost its seat re-takes a seat if one is free, otherwise
 * the booking fails and the payment is refunded.
 */
export function confirmPayment(
  orderId: string,
  paymentId: string,
  via: PaymentVerifiedVia,
): ConfirmOutcome {
  const booking = db.bookings.find((candidate) => candidate.razorpayOrderId === orderId);
  if (!booking) return 'not_found';

  const existing = db.payments.find((candidate) => candidate.razorpayPaymentId === paymentId);
  upsertPayment(booking, paymentId, {
    status:
      existing?.status === PAYMENT_STATUS.REFUNDED
        ? PAYMENT_STATUS.REFUNDED
        : PAYMENT_STATUS.CAPTURED,
    verifiedVia: existing?.verifiedVia ?? via,
  });
  db.pendingWebhooks = db.pendingWebhooks.filter((webhook) => webhook.paymentId !== paymentId);

  if (booking.status === BOOKING_STATUS.CONFIRMED) return 'already_confirmed';
  if (booking.status === BOOKING_STATUS.PENDING) {
    transitionBooking(booking, BOOKING_STATUS.CONFIRMED, 'Payment captured', via);
    return 'confirmed';
  }

  const course = findCourse(booking.courseId);
  if (course && hasFreeSeat(course)) {
    transitionBooking(
      booking,
      BOOKING_STATUS.CONFIRMED,
      'Late payment captured; seat re-taken',
      via,
    );
    return 'confirmed';
  }
  transitionBooking(
    booking,
    BOOKING_STATUS.FAILED,
    'Late payment captured but no seat left; refunded',
    via,
  );
  upsertPayment(booking, paymentId, {
    status: PAYMENT_STATUS.REFUNDED,
    refundId: razorpayStyleId('rfnd'),
  });
  return 'refunded';
}

/** What the Razorpay `payment.failed` webhook does: count the attempt, fail at the limit. */
export function recordFailedAttempt(
  booking: MockBooking,
  paymentId: string | undefined,
  code?: string,
  description?: string,
): void {
  if (paymentId) {
    upsertPayment(booking, paymentId, {
      status: PAYMENT_STATUS.FAILED,
      errorCode: code ?? null,
      errorDescription: description ?? null,
    });
  }
  if (booking.status !== BOOKING_STATUS.PENDING) return;
  booking.paymentAttempts += 1;
  if (booking.paymentAttempts >= MOCK_CONFIG.MAX_PAYMENT_ATTEMPTS) {
    transitionBooking(
      booking,
      BOOKING_STATUS.FAILED,
      'Too many failed payment attempts',
      BOOKING_TRANSITION_SOURCE.WEBHOOK,
    );
  }
}

/** Delivers simulated webhooks that are due and expires unpaid holds (checking "Razorpay" first). */
export function runScheduledWork(now = Date.now()): void {
  for (const webhook of [...db.pendingWebhooks]) {
    if (Date.parse(webhook.deliverAt) <= now)
      confirmPayment(webhook.orderId, webhook.paymentId, 'webhook');
  }

  for (const booking of db.bookings) {
    if (booking.status !== BOOKING_STATUS.PENDING || Date.parse(booking.expiresAt) > now) continue;
    // Like the server's expiry job: a captured-but-unconfirmed payment confirms instead.
    const captured = db.pendingWebhooks.find(
      (webhook) => webhook.orderId === booking.razorpayOrderId,
    );
    if (captured) {
      confirmPayment(captured.orderId, captured.paymentId, 'reconciliation');
      continue;
    }
    transitionBooking(
      booking,
      BOOKING_STATUS.EXPIRED,
      'Hold expired without payment',
      BOOKING_TRANSITION_SOURCE.EXPIRY_JOB,
    );
  }
}
