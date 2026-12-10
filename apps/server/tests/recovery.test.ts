import {
  BOOKING_STATUS,
  PAYMENT_STATUS,
  PAYMENT_VERIFIED_VIA,
  ROLE,
  type BookingDto,
  type ReconciliationSummary,
} from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { GATEWAY_REFUND_STATUS } from '../src/modules/payments/gateway/PaymentGateway';
import { GATEWAY_PAYMENT_STATUS } from '../src/modules/payments/gateway/PaymentGateway';
import { PaymentModel } from '../src/modules/payments/payment.model';
import { useTestDatabase } from './helpers/database';
import {
  bearer,
  countSeatHolding,
  createHarness,
  envelopeData,
  type BookedOrder,
  type Harness,
} from './helpers/harness';

useTestDatabase();

describe('payment recovery', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  /** Lets the hold run out and sweeps: the booking becomes `expired`, its seat is released. */
  async function letHoldExpire(booked: BookedOrder) {
    h.clock.advanceMinutes(20);
    h.renewToken(booked.user);
    const sweep = await h.services.bookingService.expireOverdueBookings();
    expect(sweep.expired).toBe(1);
    expect((await h.getBooking(booked.bookingId)).status).toBe(BOOKING_STATUS.EXPIRED);
  }

  async function verify(booked: BookedOrder, paymentId: string) {
    return h
      .request()
      .post('/api/payments/verify')
      .set(bearer(booked.user))
      .send(h.verifyBody(booked.orderId, paymentId));
  }

  async function reconcile(): Promise<ReconciliationSummary> {
    const admin = await h.createUser({ role: ROLE.ADMIN });
    const response = await h.request().post('/api/admin/reconcile').set(bearer(admin));
    expect(response.status).toBe(200);
    return envelopeData<ReconciliationSummary>(response.body);
  }

  describe('a payment that arrives after the hold expired', () => {
    it('confirms the booking and takes a seat again when one is free', async () => {
      const booked = await h.bookWithOrder({ capacity: 2 });
      await letHoldExpire(booked);
      expect((await h.getCourse(booked.course._id)).seatsAvailable).toBe(2);
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });

      const response = await verify(booked, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.CONFIRMED);
      const booking = await h.getBooking(booked.bookingId);
      expect(booking.isActive).toBe(true);
      expect(booking.statusHistory.map((entry) => entry.to)).toEqual([
        BOOKING_STATUS.PENDING,
        BOOKING_STATUS.EXPIRED,
        BOOKING_STATUS.CONFIRMED,
      ]);
      expect(booking.statusHistory.at(-1)?.reason).toMatch(/late payment/i);
      expect((await h.getCourse(booked.course._id)).seatsAvailable).toBe(1);
      expect(h.gateway.refunds).toHaveLength(0);
    });

    it('fails the booking and refunds the payment when no seat is left', async () => {
      const booked = await h.bookWithOrder({ capacity: 1 });
      await letHoldExpire(booked);
      const winner = await h.createUser();
      await h.bookOrFail(winner, booked.course._id); // takes the freed seat
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });

      const response = await verify(booked, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.FAILED);
      expect(h.gateway.refunds).toEqual([
        expect.objectContaining({ paymentId: payment.id, amount: 49_900 }),
      ]);
      expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
        status: PAYMENT_STATUS.REFUNDED,
        refundId: expect.any(String) as unknown,
      });
      const booking = await h.getBooking(booked.bookingId);
      expect(booking.isActive).toBe(false);
      expect(booking.statusHistory.at(-1)).toMatchObject({
        to: BOOKING_STATUS.FAILED,
        reason: expect.stringMatching(/no seat/i) as unknown,
      });
      // The other buyer keeps the seat; nothing was oversold.
      const course = await h.getCourse(booked.course._id);
      expect(course.seatsAvailable).toBe(0);
      expect(await countSeatHolding(course._id)).toBe(1);
    });

    it('refunds once even when verify, the webhook and reconciliation all see the payment', async () => {
      const booked = await h.bookWithOrder({ capacity: 1 });
      await letHoldExpire(booked);
      await h.bookOrFail(await h.createUser(), booked.course._id);
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });

      await Promise.all([
        verify(booked, payment.id),
        h.postWebhook({
          event: 'payment.captured',
          orderId: booked.orderId,
          paymentId: payment.id,
        }),
        h.postWebhook({ event: 'order.paid', orderId: booked.orderId, paymentId: payment.id }),
      ]);
      await verify(booked, payment.id);
      await reconcile();

      expect(h.gateway.refunds).toHaveLength(1);
      expect(await PaymentModel.countDocuments({ booking: booked.bookingId })).toBe(1);
    });

    it('waits for refund.processed when the gateway refunds asynchronously', async () => {
      h.gateway.refundStatus = GATEWAY_REFUND_STATUS.PENDING;
      const booked = await h.bookWithOrder({ capacity: 1 });
      await letHoldExpire(booked);
      await h.bookOrFail(await h.createUser(), booked.course._id);
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });
      await verify(booked, payment.id);

      const refundId = h.gateway.refunds[0]?.id;
      expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
        status: PAYMENT_STATUS.REFUND_PENDING,
        refundId,
      });

      await h
        .postWebhook({ event: 'refund.processed', paymentId: payment.id, refundId })
        .expect(200);

      expect((await PaymentModel.findOne({ razorpayPaymentId: payment.id }))?.status).toBe(
        PAYMENT_STATUS.REFUNDED,
      );
    });

    it('retries a refund the gateway rejected, on the next reconciliation', async () => {
      const booked = await h.bookWithOrder({ capacity: 1 });
      await letHoldExpire(booked);
      await h.bookOrFail(await h.createUser(), booked.course._id);
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });
      h.gateway.failNextCall('refundPayment');

      await verify(booked, payment.id);
      expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
        status: PAYMENT_STATUS.REFUND_PENDING,
        refundId: null,
      });

      const summary = await reconcile();

      expect(summary.refunded).toBe(1);
      expect((await PaymentModel.findOne({ razorpayPaymentId: payment.id }))?.status).toBe(
        PAYMENT_STATUS.REFUNDED,
      );
      expect(h.gateway.refunds).toHaveLength(1);
    });

    it('refunds instead of confirming when the user has booked the course again meanwhile', async () => {
      const booked = await h.bookWithOrder({ capacity: 3 });
      await letHoldExpire(booked);
      const rebooked = await h.bookOrFail(booked.user, booked.course._id);
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });

      const response = await verify(booked, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.FAILED);
      expect(h.gateway.refunds).toHaveLength(1);
      // The new booking is untouched and the counter still matches the bookings.
      expect((await h.getBooking(rebooked)).status).toBe(BOOKING_STATUS.PENDING);
      const course = await h.getCourse(booked.course._id);
      expect(course.seatsAvailable).toBe(2);
      expect(await countSeatHolding(course._id)).toBe(1);
    });
  });

  describe('reconciliation', () => {
    it('confirms a booking whose verify call and webhook never arrived', async () => {
      const booked = await h.bookWithOrder({ capacity: 3 });
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId }); // paid; app never told

      const summary = await reconcile();

      expect(summary).toEqual({ checked: 1, confirmed: 1, refunded: 0, failed: 0, errors: 0 });
      const booking = await h.getBooking(booked.bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(booking.statusHistory.at(-1)?.source).toBe(PAYMENT_VERIFIED_VIA.RECONCILIATION);
      expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
        status: PAYMENT_STATUS.CAPTURED,
        verifiedVia: PAYMENT_VERIFIED_VIA.RECONCILIATION,
      });
      expect((await h.getCourse(booked.course._id)).seatsAvailable).toBe(2);
    });

    it('is idempotent: a second run finds nothing left to do', async () => {
      const booked = await h.bookWithOrder();
      h.gateway.simulatePayment({ orderId: booked.orderId });

      await reconcile();
      const again = await reconcile();

      expect(again).toEqual({ checked: 0, confirmed: 0, refunded: 0, failed: 0, errors: 0 });
      expect(await PaymentModel.countDocuments()).toBe(1);
    });

    it('confirms a booking that expired just before its late payment was found', async () => {
      const booked = await h.bookWithOrder({ capacity: 2 });
      await letHoldExpire(booked);
      h.gateway.simulatePayment({ orderId: booked.orderId });

      const summary = await reconcile();

      expect(summary.confirmed).toBe(1);
      expect((await h.getBooking(booked.bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
      expect((await h.getCourse(booked.course._id)).seatsAvailable).toBe(1);
    });

    it('stops looking at bookings that expired long ago', async () => {
      const booked = await h.bookWithOrder();
      await letHoldExpire(booked);
      h.clock.advanceMinutes(3 * 24 * 60);
      h.gateway.simulatePayment({ orderId: booked.orderId });

      const summary = await reconcile();

      expect(summary.checked).toBe(0);
    });

    it('ignores bookings that have no order yet', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      await h.bookOrFail(user, course._id);

      expect((await reconcile()).checked).toBe(0);
      expect(h.gateway.calls.fetchOrderPayments).toBe(0);
    });

    it('records failed attempts once and fails the booking after the maximum', async () => {
      const booked = await h.bookWithOrder({ capacity: 2 });
      h.gateway.simulatePayment({ orderId: booked.orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });

      const first = await reconcile();
      const repeat = await reconcile();
      expect(first.failed).toBe(1);
      expect(repeat.failed).toBe(0);
      expect((await h.getBooking(booked.bookingId)).status).toBe(BOOKING_STATUS.PENDING);

      h.gateway.simulatePayment({ orderId: booked.orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });
      h.gateway.simulatePayment({ orderId: booked.orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });
      await reconcile();

      const booking = await h.getBooking(booked.bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.FAILED);
      expect((await h.getCourse(booked.course._id)).seatsAvailable).toBe(2);
    });

    it('keeps going when the gateway fails for one booking, and reports the error', async () => {
      const broken = await h.bookWithOrder();
      const healthy = await h.bookWithOrder();
      h.gateway.simulatePayment({ orderId: broken.orderId });
      h.gateway.simulatePayment({ orderId: healthy.orderId });
      h.gateway.failNextCall('fetchOrderPayments');

      const summary = await reconcile();

      expect(summary).toMatchObject({ checked: 2, confirmed: 1, errors: 1 });
      const statuses = await Promise.all(
        [broken, healthy].map(async (booked) => (await h.getBooking(booked.bookingId)).status),
      );
      expect(statuses.sort()).toEqual([BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.PENDING]);

      // The next run picks up the one that failed.
      expect((await reconcile()).confirmed).toBe(1);
    });
  });
});
