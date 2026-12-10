import { BOOKING_STATUS, ERROR_CODE, PAYMENT_STATUS, PAYMENT_VERIFIED_VIA } from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { PaymentModel } from '../src/modules/payments/payment.model';
import {
  WEBHOOK_EVENT_STATUS,
  WebhookEventModel,
} from '../src/modules/webhooks/webhookEvent.model';
import { useTestDatabase } from './helpers/database';
import {
  createHarness,
  envelopeData,
  errorCode,
  signWebhookBody,
  type Harness,
} from './helpers/harness';
import { GATEWAY_PAYMENT_STATUS } from '../src/modules/payments/gateway/PaymentGateway';

useTestDatabase();

describe('Razorpay webhook', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  const confirmations = async (bookingId: string) =>
    (await h.getBooking(bookingId)).statusHistory.filter(
      (entry) => entry.to === BOOKING_STATUS.CONFIRMED,
    );

  describe('signature', () => {
    it('rejects a bad signature with 400 and processes nothing', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });

      const response = await h.postWebhook({
        event: 'payment.captured',
        orderId,
        paymentId: payment.id,
        signature: 'deadbeef'.repeat(8),
      });

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.INVALID_WEBHOOK_SIGNATURE);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
      expect(await WebhookEventModel.countDocuments()).toBe(0);
      expect(h.gateway.calls.fetchPayment).toBe(0);
    });

    /** A captured-payment webhook body, as the raw string Razorpay would send. */
    async function capturedBody() {
      const { orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      return JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: payment.id, order_id: orderId } } },
      });
    }

    function post(body: string, headers: Record<string, string>) {
      return h
        .request()
        .post('/api/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set(headers)
        .send(body);
    }

    it('rejects a missing signature, and a body changed after it was signed', async () => {
      const body = await capturedBody();

      const unsigned = await post(body, { 'x-razorpay-event-id': 'evt_unsigned' });
      // The signature covers the exact raw bytes: one extra space invalidates it.
      const tampered = await post(`${body} `, {
        'x-razorpay-event-id': 'evt_tampered',
        'x-razorpay-signature': signWebhookBody(body),
      });
      const intact = await post(body, {
        'x-razorpay-event-id': 'evt_intact',
        'x-razorpay-signature': signWebhookBody(body),
      });

      expect(unsigned.status).toBe(400);
      expect(tampered.status).toBe(400);
      expect(errorCode(tampered.body)).toBe(ERROR_CODE.INVALID_WEBHOOK_SIGNATURE);
      expect(intact.status).toBe(200);
    });

    it('needs an event id', async () => {
      const body = await capturedBody();

      const response = await post(body, { 'x-razorpay-signature': signWebhookBody(body) });

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.VALIDATION_ERROR);
    });

    it('rejects a signed body that is not a Razorpay event', async () => {
      const body = JSON.stringify({ hello: 'world' });

      const response = await post(body, {
        'x-razorpay-event-id': 'evt_junk',
        'x-razorpay-signature': signWebhookBody(body),
      });

      expect(response.status).toBe(400);
      expect(await WebhookEventModel.countDocuments()).toBe(0);
    });
  });

  describe('confirming payments', () => {
    it.each(['payment.captured', 'order.paid', 'payment.authorized'])(
      'confirms the booking on %s',
      async (event) => {
        const { bookingId, orderId } = await h.bookWithOrder();
        const payment = h.gateway.simulatePayment({
          orderId,
          status:
            event === 'payment.authorized'
              ? GATEWAY_PAYMENT_STATUS.AUTHORIZED
              : GATEWAY_PAYMENT_STATUS.CAPTURED,
        });

        const response = await h.postWebhook({ event, orderId, paymentId: payment.id });

        expect(response.status).toBe(200);
        expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
        expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
          status: PAYMENT_STATUS.CAPTURED,
          verifiedVia: PAYMENT_VERIFIED_VIA.WEBHOOK,
        });
        expect(await WebhookEventModel.findOne().lean()).toMatchObject({
          event,
          status: WEBHOOK_EVENT_STATUS.PROCESSED,
          razorpayOrderId: orderId,
          attempts: 1,
        });
      },
    );

    it('does not trust the payload: a captured event for a payment the gateway never saw confirms nothing', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();

      const response = await h.postWebhook({
        event: 'payment.captured',
        orderId,
        paymentId: 'pay_ForgedByAnAttacker',
      });

      expect(response.status).toBe(500); // the gateway has no such payment: Razorpay will retry
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
    });

    it('does not confirm when the gateway says the payment was for a different amount', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId, amount: 1 });

      await h.postWebhook({ event: 'payment.captured', orderId, paymentId: payment.id });

      expect((await h.getBooking(bookingId)).status).not.toBe(BOOKING_STATUS.CONFIRMED);
    });

    it('acknowledges events for orders it does not own and event types it ignores', async () => {
      const unknownOrder = await h.postWebhook({
        event: 'payment.captured',
        orderId: 'order_SomeoneElses',
        paymentId: 'pay_SomeoneElses',
      });
      const ignored = await h.postWebhook({
        event: 'invoice.paid',
        orderId: 'order_X',
        paymentId: 'pay_X',
      });

      expect(unknownOrder.status).toBe(200);
      expect(ignored.status).toBe(200);
      expect(await PaymentModel.countDocuments()).toBe(0);
    });
  });

  describe('idempotency', () => {
    it('processes a redelivered event once: the later deliveries are skipped', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      const delivery = {
        event: 'payment.captured',
        orderId,
        paymentId: payment.id,
        eventId: 'evt_dup',
      };

      const responses = [
        await h.postWebhook(delivery),
        await h.postWebhook(delivery),
        await h.postWebhook(delivery),
      ];

      expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
      expect(responses.map((r) => envelopeData<{ duplicate: boolean }>(r.body).duplicate)).toEqual([
        false,
        true,
        true,
      ]);
      // The handler ran once: one gateway lookup, one event row, one payment, one confirmation.
      expect(h.gateway.calls.fetchPayment).toBe(1);
      expect(await WebhookEventModel.countDocuments()).toBe(1);
      expect(await PaymentModel.countDocuments()).toBe(1);
      expect(await confirmations(bookingId)).toHaveLength(1);
    });

    it('processes the same event once when the deliveries arrive in parallel', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      const delivery = {
        event: 'payment.captured',
        orderId,
        paymentId: payment.id,
        eventId: 'evt_par',
      };

      const responses = await Promise.all(Array.from({ length: 6 }, () => h.postWebhook(delivery)));

      for (const response of responses) expect(response.status).toBe(200);
      const processed = responses.filter(
        (r) => !envelopeData<{ duplicate: boolean }>(r.body).duplicate,
      );
      expect(processed).toHaveLength(1);
      expect(await WebhookEventModel.countDocuments()).toBe(1);
      expect(await PaymentModel.countDocuments()).toBe(1);
      expect(await confirmations(bookingId)).toHaveLength(1);
    });

    it('stays harmless when different events carry the same payment (second layer: conditional transitions)', async () => {
      const { bookingId, orderId, course } = await h.bookWithOrder({ capacity: 3 });
      const payment = h.gateway.simulatePayment({ orderId });

      await h.postWebhook({ event: 'payment.captured', orderId, paymentId: payment.id });
      await h.postWebhook({ event: 'order.paid', orderId, paymentId: payment.id });
      await h.postWebhook({ event: 'payment.captured', orderId, paymentId: payment.id });

      expect(await WebhookEventModel.countDocuments()).toBe(3); // three distinct event ids
      expect(await PaymentModel.countDocuments()).toBe(1);
      expect(await confirmations(bookingId)).toHaveLength(1);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(2);
    });

    it('answers 500 when processing fails, and a redelivery of the same event then succeeds', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      const delivery = {
        event: 'payment.captured',
        orderId,
        paymentId: payment.id,
        eventId: 'evt_retry',
      };
      h.gateway.failNextCall('fetchPayment');

      const first = await h.postWebhook(delivery);

      expect(first.status).toBe(500); // Razorpay retries on a non-2xx
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
      expect(await WebhookEventModel.findOne({ eventId: 'evt_retry' }).lean()).toMatchObject({
        status: WEBHOOK_EVENT_STATUS.FAILED,
        error: expect.stringContaining('failed') as unknown,
      });

      const redelivery = await h.postWebhook(delivery);

      expect(redelivery.status).toBe(200);
      expect(envelopeData<{ duplicate: boolean }>(redelivery.body).duplicate).toBe(false);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(await WebhookEventModel.findOne({ eventId: 'evt_retry' }).lean()).toMatchObject({
        status: WEBHOOK_EVENT_STATUS.PROCESSED,
        attempts: 2,
        error: null,
      });
    });

    it('lets only one of several parallel redeliveries take over a failed event', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      const delivery = {
        event: 'payment.captured',
        orderId,
        paymentId: payment.id,
        eventId: 'evt_take',
      };
      h.gateway.failNextCall('fetchPayment');
      await h.postWebhook(delivery).expect(500);

      const responses = await Promise.all(Array.from({ length: 5 }, () => h.postWebhook(delivery)));

      const ran = responses.filter((r) => !envelopeData<{ duplicate: boolean }>(r.body).duplicate);
      expect(ran).toHaveLength(1);
      expect(await confirmations(bookingId)).toHaveLength(1);
    });
  });

  describe('failed payments', () => {
    it('records a failed attempt and keeps the booking open until the attempts run out', async () => {
      const { bookingId, orderId, course } = await h.bookWithOrder({ capacity: 2 });
      const fail = () =>
        h.gateway.simulatePayment({ orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });
      const [first, second, third] = [fail(), fail(), fail()] as const;

      for (const payment of [first, second]) {
        await h
          .postWebhook({ event: 'payment.failed', orderId, paymentId: payment.id })
          .expect(200);
      }
      let booking = await h.getBooking(bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.PENDING);
      expect(booking.paymentAttempts).toBe(2);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(1);

      await h.postWebhook({ event: 'payment.failed', orderId, paymentId: third.id }).expect(200);

      booking = await h.getBooking(bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.FAILED);
      expect(booking.isActive).toBe(false);
      expect(booking.statusHistory.at(-1)?.reason).toMatch(/failed 3 times/);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(2);
      expect(await PaymentModel.countDocuments({ status: PAYMENT_STATUS.FAILED })).toBe(3);
    });

    it('counts a failed payment once however many times it is reported', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });

      for (let i = 0; i < 4; i += 1) {
        await h.postWebhook({ event: 'payment.failed', orderId, paymentId: payment.id });
      }

      const booking = await h.getBooking(bookingId);
      expect(booking.paymentAttempts).toBe(1);
      expect(booking.status).toBe(BOOKING_STATUS.PENDING);
      expect(await PaymentModel.countDocuments({ booking: bookingId })).toBe(1);
    });

    it('never turns a captured payment into a failed one', async () => {
      const { bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      await h.postWebhook({ event: 'payment.captured', orderId, paymentId: payment.id });

      await h.postWebhook({ event: 'payment.failed', orderId, paymentId: payment.id });

      expect((await PaymentModel.findOne({ razorpayPaymentId: payment.id }))?.status).toBe(
        PAYMENT_STATUS.CAPTURED,
      );
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
    });
  });
});
