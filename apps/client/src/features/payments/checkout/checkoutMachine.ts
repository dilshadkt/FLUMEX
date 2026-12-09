import { BOOKING_STATUS, type BookingDto, type BookingStatus } from '@app/shared';
import { isHoldActive } from '@/features/bookings/rules';

/**
 * The local payment flow on the checkout page:
 *
 *   idle → creating_order → awaiting_payment → verifying → verified
 *                                   │               └→ confirming (polling) → still_processing
 *                                   ├→ payment_failed (retry)
 *                                   └→ dismissed (retry)
 *   any step can end in `error` (retry).
 *
 * This flow never decides that a booking is confirmed. `resolveCheckoutView` combines it with
 * the server's booking, and only `booking.status === 'confirmed'` shows "Confirmed".
 */
export type CheckoutFlow =
  | { status: 'idle' }
  | { status: 'creating_order' }
  | { status: 'awaiting_payment' }
  | { status: 'verifying' }
  | { status: 'verified' }
  | { status: 'confirming' }
  | { status: 'still_processing' }
  | { status: 'payment_failed'; message: string }
  | { status: 'dismissed' }
  | { status: 'error'; message: string };

export type CheckoutEvent =
  | { type: 'PAY' }
  | { type: 'ORDER_CREATED' }
  | { type: 'ORDER_FAILED'; message: string }
  | { type: 'CHECKOUT_SUCCEEDED' }
  | { type: 'CHECKOUT_FAILED'; message: string }
  | { type: 'CHECKOUT_DISMISSED' }
  | { type: 'VERIFIED'; bookingStatus: BookingStatus }
  | { type: 'VERIFY_INCONCLUSIVE' }
  | { type: 'VERIFY_REJECTED'; message: string }
  | { type: 'POLL_TIMED_OUT' };

export const INITIAL_CHECKOUT_FLOW: CheckoutFlow = { status: 'idle' };

const RETRYABLE: readonly CheckoutView['status'][] = [
  'idle',
  'payment_failed',
  'dismissed',
  'error',
];

/** True when the Pay button may start a new payment attempt from this state. */
export function canStartPayment(state: Pick<CheckoutView, 'status'>): boolean {
  return RETRYABLE.includes(state.status);
}

/** Events that do not apply to the current state are ignored, which also blocks double clicks. */
export function checkoutReducer(flow: CheckoutFlow, event: CheckoutEvent): CheckoutFlow {
  switch (event.type) {
    case 'PAY':
      return canStartPayment(flow) ? { status: 'creating_order' } : flow;
    case 'ORDER_CREATED':
      return flow.status === 'creating_order' ? { status: 'awaiting_payment' } : flow;
    case 'ORDER_FAILED':
      return flow.status === 'creating_order' || flow.status === 'awaiting_payment'
        ? { status: 'error', message: event.message }
        : flow;
    case 'CHECKOUT_SUCCEEDED':
      return flow.status === 'awaiting_payment' ? { status: 'verifying' } : flow;
    case 'CHECKOUT_FAILED':
      return flow.status === 'awaiting_payment'
        ? { status: 'payment_failed', message: event.message }
        : flow;
    case 'CHECKOUT_DISMISSED':
      return flow.status === 'awaiting_payment' ? { status: 'dismissed' } : flow;
    case 'VERIFIED':
      if (flow.status !== 'verifying') return flow;
      if (event.bookingStatus === BOOKING_STATUS.CONFIRMED) return { status: 'verified' };
      // Captured but not confirmed yet (e.g. capture pending): the webhook or reconciliation
      // will finish it, so keep asking the server.
      if (event.bookingStatus === BOOKING_STATUS.PENDING) return { status: 'confirming' };
      // failed/cancelled/expired: the booking itself now says what happened.
      return { status: 'idle' };
    case 'VERIFY_INCONCLUSIVE':
      return flow.status === 'verifying' ? { status: 'confirming' } : flow;
    case 'VERIFY_REJECTED':
      return flow.status === 'verifying' ? { status: 'error', message: event.message } : flow;
    case 'POLL_TIMED_OUT':
      return flow.status === 'confirming' ? { status: 'still_processing' } : flow;
  }
}

export type CheckoutView =
  | CheckoutFlow
  | { status: 'confirmed' }
  | { status: 'expired' }
  | { status: 'closed'; bookingStatus: BookingStatus };

/** While money may be moving, the flow state wins over a stale-looking booking status. */
const IN_FLIGHT: readonly CheckoutFlow['status'][] = [
  'awaiting_payment',
  'verifying',
  'confirming',
  'still_processing',
];

/** What the page shows: the server's booking first, then the local flow. */
export function resolveCheckoutView(
  flow: CheckoutFlow,
  booking: Pick<BookingDto, 'status' | 'expiresAt'>,
  now: number,
): CheckoutView {
  if (booking.status === BOOKING_STATUS.CONFIRMED) return { status: 'confirmed' };
  if (IN_FLIGHT.includes(flow.status)) return flow;
  if (booking.status === BOOKING_STATUS.CANCELLED || booking.status === BOOKING_STATUS.FAILED) {
    return { status: 'closed', bookingStatus: booking.status };
  }
  if (booking.status === BOOKING_STATUS.EXPIRED || !isHoldActive(booking, now)) {
    return { status: 'expired' };
  }
  // `verified` with a still-pending booking means the cache has not caught up yet.
  if (flow.status === 'verified') return { status: 'confirming' };
  return flow;
}
