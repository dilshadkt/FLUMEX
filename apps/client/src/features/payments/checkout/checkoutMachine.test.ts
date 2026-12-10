import { BOOKING_STATUS } from '@app/shared';
import { describe, expect, it } from 'vitest';
import {
  canStartPayment,
  checkoutReducer,
  INITIAL_CHECKOUT_FLOW,
  resolveCheckoutView,
  type CheckoutEvent,
  type CheckoutFlow,
} from './checkoutMachine';

function run(events: CheckoutEvent[], from: CheckoutFlow = INITIAL_CHECKOUT_FLOW): CheckoutFlow {
  return events.reduce(checkoutReducer, from);
}

const NOW = Date.parse('2031-06-01T10:00:00.000Z');
const holdEndsLater = new Date(NOW + 600_000).toISOString();
const holdEndedEarlier = new Date(NOW - 1000).toISOString();

describe('checkoutReducer', () => {
  it('walks the happy path: idle → creating_order → awaiting_payment → verifying → verified', () => {
    const states: string[] = [];
    let flow = INITIAL_CHECKOUT_FLOW;
    for (const event of [
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_SUCCEEDED' },
      { type: 'VERIFIED', bookingStatus: BOOKING_STATUS.CONFIRMED },
    ] satisfies CheckoutEvent[]) {
      flow = checkoutReducer(flow, event);
      states.push(flow.status);
    }

    expect(states).toEqual(['creating_order', 'awaiting_payment', 'verifying', 'verified']);
  });

  it('keeps polling when verify says the booking is still pending', () => {
    const flow = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_SUCCEEDED' },
      { type: 'VERIFIED', bookingStatus: BOOKING_STATUS.PENDING },
    ]);

    expect(flow.status).toBe('confirming');
  });

  it('polls after an inconclusive verify (offline or 5xx), then gives up with still_processing', () => {
    const confirming = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_SUCCEEDED' },
      { type: 'VERIFY_INCONCLUSIVE' },
    ]);
    expect(confirming.status).toBe('confirming');

    expect(checkoutReducer(confirming, { type: 'POLL_TIMED_OUT' }).status).toBe('still_processing');
  });

  it('shows an error when verification is rejected', () => {
    const flow = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_SUCCEEDED' },
      { type: 'VERIFY_REJECTED', message: 'Bad signature' },
    ]);

    expect(flow).toEqual({ status: 'error', message: 'Bad signature' });
  });

  it('hands over to the booking when verify reports a terminal status', () => {
    const flow = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_SUCCEEDED' },
      { type: 'VERIFIED', bookingStatus: BOOKING_STATUS.FAILED },
    ]);

    expect(flow.status).toBe('idle');
  });

  it('allows a retry after a failed payment, a dismissed window or an error', () => {
    const afterFailure = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_FAILED', message: 'Declined' },
    ]);
    const afterDismiss = run([
      { type: 'PAY' },
      { type: 'ORDER_CREATED' },
      { type: 'CHECKOUT_DISMISSED' },
    ]);
    const afterError = run([{ type: 'PAY' }, { type: 'ORDER_FAILED', message: 'Offline' }]);

    expect(afterFailure).toEqual({ status: 'payment_failed', message: 'Declined' });
    expect(afterDismiss.status).toBe('dismissed');
    expect(afterError.status).toBe('error');
    for (const state of [afterFailure, afterDismiss, afterError]) {
      expect(canStartPayment(state)).toBe(true);
      expect(checkoutReducer(state, { type: 'PAY' }).status).toBe('creating_order');
    }
  });

  it('ignores a second PAY while a payment is in flight (double click)', () => {
    for (const status of [
      'creating_order',
      'awaiting_payment',
      'verifying',
      'confirming',
    ] as const) {
      const flow: CheckoutFlow = { status };
      expect(canStartPayment(flow)).toBe(false);
      expect(checkoutReducer(flow, { type: 'PAY' })).toBe(flow);
    }
  });

  it('ignores events that do not apply to the current state', () => {
    expect(checkoutReducer(INITIAL_CHECKOUT_FLOW, { type: 'CHECKOUT_SUCCEEDED' })).toBe(
      INITIAL_CHECKOUT_FLOW,
    );
    expect(
      checkoutReducer(INITIAL_CHECKOUT_FLOW, { type: 'VERIFIED', bookingStatus: 'confirmed' }),
    ).toBe(INITIAL_CHECKOUT_FLOW);
    const verifying: CheckoutFlow = { status: 'verifying' };
    expect(checkoutReducer(verifying, { type: 'CHECKOUT_DISMISSED' })).toBe(verifying);
  });
});

describe('resolveCheckoutView', () => {
  const pending = { status: BOOKING_STATUS.PENDING, expiresAt: holdEndsLater };

  it('says confirmed only when the server booking is confirmed', () => {
    expect(
      resolveCheckoutView({ status: 'idle' }, { ...pending, status: 'confirmed' }, NOW),
    ).toEqual({ status: 'confirmed' });
    // A "verified" flow alone, with a booking that is still pending, is not confirmation.
    expect(resolveCheckoutView({ status: 'verified' }, pending, NOW)).toEqual({
      status: 'confirming',
    });
  });

  it.each(['awaiting_payment', 'verifying', 'confirming', 'still_processing'] as const)(
    'shows the in-flight %s state even if the booking looks past its hold',
    (status) => {
      const view = resolveCheckoutView(
        { status },
        { status: BOOKING_STATUS.PENDING, expiresAt: holdEndedEarlier },
        NOW,
      );
      expect(view.status).toBe(status);
    },
  );

  it('shows expired when the hold has run out, and closed for cancelled or failed bookings', () => {
    expect(
      resolveCheckoutView({ status: 'idle' }, { ...pending, expiresAt: holdEndedEarlier }, NOW),
    ).toEqual({ status: 'expired' });
    expect(resolveCheckoutView({ status: 'idle' }, { ...pending, status: 'expired' }, NOW)).toEqual(
      { status: 'expired' },
    );
    expect(resolveCheckoutView({ status: 'idle' }, { ...pending, status: 'failed' }, NOW)).toEqual({
      status: 'closed',
      bookingStatus: 'failed',
    });
    expect(
      resolveCheckoutView({ status: 'idle' }, { ...pending, status: 'cancelled' }, NOW),
    ).toEqual({ status: 'closed', bookingStatus: 'cancelled' });
  });

  it('falls back to the local flow for a live pending booking', () => {
    expect(resolveCheckoutView({ status: 'dismissed' }, pending, NOW)).toEqual({
      status: 'dismissed',
    });
  });
});
