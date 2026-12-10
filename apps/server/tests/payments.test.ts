import {
  BOOKING_STATUS,
  ERROR_CODE,
  PAYMENT_STATUS,
  PAYMENT_VERIFIED_VIA,
  type BookingDto,
  type CreateOrderResponse,
  type Paginated,
  type PaymentDto,
  type VerifyPaymentInput,
} from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BookingModel } from '../src/modules/bookings/booking.model';
import { GATEWAY_PAYMENT_STATUS } from '../src/modules/payments/gateway/PaymentGateway';
import { PaymentModel } from '../src/modules/payments/payment.model';
import { useTestDatabase } from './helpers/database';
import {
  RAZORPAY_KEY_SECRET,
  bearer,
  createHarness,
  envelopeData,
  errorCode,
  type Harness,
} from './helpers/harness';

useTestDatabase();

describe('payments', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  async function verify(
    user: Parameters<typeof bearer>[0],
    orderId: string,
    paymentId: string,
    body: VerifyPaymentInput = h.verifyBody(orderId, paymentId),
  ) {
    return h.request().post('/api/payments/verify').set(bearer(user)).send(body);
  }

  describe('creating an order', () => {
    it('uses the booking’s price snapshot, never an amount from the client', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ price: 250_000 });
      const bookingId = await h.bookOrFail(user, course._id);

      const response = await h
        .request()
        .post('/api/payments/orders')
        .set(bearer(user))
        .send({ bookingId, amount: 1, currency: 'USD' });

      expect(response.status).toBe(200);
      const order = envelopeData<CreateOrderResponse>(response.body);
      expect(order).toMatchObject({
        amount: 250_000,
        currency: 'INR',
        keyId: 'rzp_test_unit',
        prefill: { name: user.name, email: user.email },
      });
      expect(order.booking.id).toBe(bookingId);
      expect(h.gateway.orders.get(order.orderId)).toMatchObject({
        amount: 250_000,
        currency: 'INR',
        receipt: bookingId,
      });
      expect((await h.getBooking(bookingId)).razorpayOrderId).toBe(order.orderId);
    });

    it('never exposes the key secret', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);

      const response = await h.request().post('/api/payments/orders').set(bearer(user)).send({
        bookingId,
      });

      expect(JSON.stringify(response.body)).not.toContain(RAZORPAY_KEY_SECRET);
    });

    it('is idempotent per booking: the same order comes back, and only one is created', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();

      const again = await h.createOrder(user, bookingId);

      expect(again).toBe(orderId);
      expect(h.gateway.calls.createOrder).toBe(1);
    });

    it('settles on one order when requests race', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);

      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          h.request().post('/api/payments/orders').set(bearer(user)).send({ bookingId }),
        ),
      );

      const orderIds = new Set(
        responses.map((response) => envelopeData<CreateOrderResponse>(response.body).orderId),
      );
      expect(orderIds.size).toBe(1);
      expect((await h.getBooking(bookingId)).razorpayOrderId).toBe([...orderIds][0]);
    });

    it.each([
      ['a cancelled booking', BOOKING_STATUS.CANCELLED, ERROR_CODE.BOOKING_NOT_PAYABLE],
      ['a confirmed booking', BOOKING_STATUS.CONFIRMED, ERROR_CODE.BOOKING_NOT_PAYABLE],
      ['an expired booking', BOOKING_STATUS.EXPIRED, ERROR_CODE.BOOKING_EXPIRED],
    ])('refuses %s', async (_label, status, code) => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);
      await BookingModel.updateOne({ _id: bookingId }, { status });

      const response = await h.request().post('/api/payments/orders').set(bearer(user)).send({
        bookingId,
      });

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(code);
      expect(h.gateway.calls.createOrder).toBe(0);
    });

    it('refuses a pending booking whose hold has run out (BOOKING_EXPIRED)', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);
      h.clock.advanceMinutes(16);
      h.renewToken(user);

      const response = await h.request().post('/api/payments/orders').set(bearer(user)).send({
        bookingId,
      });

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(ERROR_CODE.BOOKING_EXPIRED);
    });

    it("answers 404, and never calls the gateway, for another user's booking", async () => {
      const [alice, mallory] = [await h.createUser(), await h.createUser()];
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(alice, course._id);

      const response = await h.request().post('/api/payments/orders').set(bearer(mallory)).send({
        bookingId,
      });

      expect(response.status).toBe(404);
      expect(h.gateway.calls.createOrder).toBe(0);
    });
  });

  describe('verifying a payment', () => {
    it('confirms the booking when the signature is valid and the gateway says captured', async () => {
      const { user, bookingId, orderId, course } = await h.bookWithOrder({ capacity: 4 });
      const payment = h.gateway.simulatePayment({ orderId });

      const response = await verify(user, orderId, payment.id);

      expect(response.status).toBe(200);
      const booking = envelopeData<BookingDto>(response.body);
      expect(booking.status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(booking.confirmedAt).not.toBeNull();
      expect(booking.statusHistory.at(-1)).toMatchObject({
        from: BOOKING_STATUS.PENDING,
        to: BOOKING_STATUS.CONFIRMED,
        source: PAYMENT_VERIFIED_VIA.CHECKOUT,
      });
      const stored = await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean();
      expect(stored).toMatchObject({
        status: PAYMENT_STATUS.CAPTURED,
        amount: 49_900,
        verifiedVia: PAYMENT_VERIFIED_VIA.CHECKOUT,
        booking: expect.anything() as unknown,
      });
      expect((await h.getBooking(bookingId)).isActive).toBe(true);
      // The seat was taken when the booking was made; confirming keeps it.
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(3);
    });

    it('captures an authorized payment before confirming', async () => {
      const { user, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({
        orderId,
        status: GATEWAY_PAYMENT_STATUS.AUTHORIZED,
      });

      const response = await verify(user, orderId, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(h.gateway.calls.capturePayment).toBe(1);
      expect(h.gateway.payments.get(payment.id)?.status).toBe(GATEWAY_PAYMENT_STATUS.CAPTURED);
    });

    it('rejects an invalid signature (400) and leaves the booking pending', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId }); // really paid at the gateway

      const response = await verify(user, orderId, payment.id, {
        ...h.verifyBody(orderId, payment.id),
        razorpay_signature: 'f'.repeat(64),
      });

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.PAYMENT_VERIFICATION_FAILED);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
      // The gateway is not even asked: a bad signature ends it.
      expect(h.gateway.calls.fetchPayment).toBe(0);
    });

    it('rejects a signature of the wrong length and a signature made with another secret', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      const valid = h.verifyBody(orderId, payment.id);

      const tooShort = await verify(user, orderId, payment.id, {
        ...valid,
        razorpay_signature: valid.razorpay_signature.slice(0, 10),
      });
      const wrongSecret = await verify(user, orderId, payment.id, {
        ...valid,
        razorpay_signature: valid.razorpay_signature.replace(/^./, (c) => (c === 'a' ? 'b' : 'a')),
      });

      expect(tooShort.status).toBe(400);
      expect(wrongSecret.status).toBe(400);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
    });

    it('rejects a payment that belongs to another order, even with a valid signature', async () => {
      const first = await h.bookWithOrder();
      const second = await h.bookWithOrder();
      const secondsPayment = h.gateway.simulatePayment({ orderId: second.orderId });

      // A genuine signature over (first order | second order's payment).
      const response = await verify(first.user, first.orderId, secondsPayment.id);

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.PAYMENT_VERIFICATION_FAILED);
      expect((await h.getBooking(first.bookingId)).status).toBe(BOOKING_STATUS.PENDING);
      expect((await h.getBooking(second.bookingId)).status).toBe(BOOKING_STATUS.PENDING);
    });

    it('does not confirm when the paid amount differs from the booking, and flags it', async () => {
      const { user, bookingId, orderId, course } = await h.bookWithOrder({ capacity: 3 });
      const payment = h.gateway.simulatePayment({ orderId, amount: 100 });

      const response = await verify(user, orderId, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.FAILED);
      const booking = await h.getBooking(bookingId);
      expect(booking.status).not.toBe(BOOKING_STATUS.CONFIRMED);
      expect(booking.confirmedAt).toBeNull();
      expect((await PaymentModel.findOne({ razorpayPaymentId: payment.id }))?.errorCode).toBe(
        'AMOUNT_MISMATCH',
      );
      // The failed booking gave its seat back.
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(3);
    });

    it('does not confirm when the currency differs', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId, currency: 'USD' });

      await verify(user, orderId, payment.id);

      expect((await h.getBooking(bookingId)).status).not.toBe(BOOKING_STATUS.CONFIRMED);
    });

    it('stays pending when the gateway reports the payment failed', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });

      const response = await verify(user, orderId, payment.id);

      expect(envelopeData<BookingDto>(response.body).status).toBe(BOOKING_STATUS.PENDING);
      expect((await h.getBooking(bookingId)).confirmedAt).toBeNull();
    });

    it('surfaces a gateway outage as an error and leaves the booking pending, so it can be retried', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });
      h.gateway.failNextCall('fetchPayment');

      const failed = await verify(user, orderId, payment.id);
      expect(failed.status).toBe(500);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);

      const retried = await verify(user, orderId, payment.id);
      expect(envelopeData<BookingDto>(retried.body).status).toBe(BOOKING_STATUS.CONFIRMED);
    });

    it('is idempotent: verifying twice gives one Payment and one confirmation', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId });

      const first = await verify(user, orderId, payment.id);
      const second = await verify(user, orderId, payment.id);

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(envelopeData<BookingDto>(second.body).status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(await PaymentModel.countDocuments({ booking: bookingId })).toBe(1);
      const confirmations = (await h.getBooking(bookingId)).statusHistory.filter(
        (entry) => entry.to === BOOKING_STATUS.CONFIRMED,
      );
      expect(confirmations).toHaveLength(1);
    });

    it('is idempotent under parallel verify calls and a webhook arriving at the same time', async () => {
      const { user, bookingId, orderId, course } = await h.bookWithOrder({ capacity: 2 });
      const payment = h.gateway.simulatePayment({ orderId });

      const responses = await Promise.all([
        ...Array.from({ length: 4 }, () => verify(user, orderId, payment.id)),
        h.postWebhook({ event: 'payment.captured', orderId, paymentId: payment.id }),
        h.postWebhook({ event: 'order.paid', orderId, paymentId: payment.id }),
      ]);

      for (const response of responses) expect(response.status).toBe(200);
      expect(await PaymentModel.countDocuments({ booking: bookingId })).toBe(1);
      const booking = await h.getBooking(bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.CONFIRMED);
      expect(booking.statusHistory.filter((e) => e.to === BOOKING_STATUS.CONFIRMED)).toHaveLength(
        1,
      );
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(1);
    });

    it("answers 404 for another user's order, and does not touch the gateway", async () => {
      const { orderId } = await h.bookWithOrder();
      const mallory = await h.createUser();
      const payment = h.gateway.simulatePayment({ orderId });

      const response = await verify(mallory, orderId, payment.id);

      expect(response.status).toBe(404);
      expect(h.gateway.calls.fetchPayment).toBe(0);
    });

    it('validates the shape of the request', async () => {
      const user = await h.createUser();
      const response = await h
        .request()
        .post('/api/payments/verify')
        .set(bearer(user))
        .send({ razorpay_order_id: 'x', razorpay_payment_id: 'y' });

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.VALIDATION_ERROR);
    });
  });

  describe('recording a failure from Checkout', () => {
    it('stores the attempt without changing the booking', async () => {
      const { user, bookingId, orderId } = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId, status: GATEWAY_PAYMENT_STATUS.FAILED });

      const response = await h.request().post('/api/payments/failure').set(bearer(user)).send({
        razorpay_order_id: orderId,
        razorpay_payment_id: payment.id,
        code: 'BAD_REQUEST_ERROR',
        description: 'Card declined',
      });

      expect(response.status).toBe(200);
      expect(await PaymentModel.findOne({ razorpayPaymentId: payment.id }).lean()).toMatchObject({
        status: PAYMENT_STATUS.FAILED,
        errorCode: 'BAD_REQUEST_ERROR',
        errorDescription: 'Card declined',
      });
      const booking = await h.getBooking(bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.PENDING);
      expect(booking.paymentAttempts).toBe(0);
    });

    it("answers 404 for another user's order", async () => {
      const { orderId } = await h.bookWithOrder();
      const mallory = await h.createUser();

      const response = await h
        .request()
        .post('/api/payments/failure')
        .set(bearer(mallory))
        .send({ razorpay_order_id: orderId });

      expect(response.status).toBe(404);
      expect(await PaymentModel.countDocuments()).toBe(0);
    });
  });

  describe('payment history', () => {
    it('lists only my payments and carries no card or raw gateway data', async () => {
      const mine = await h.bookWithOrder();
      const theirs = await h.bookWithOrder();
      const myPayment = h.gateway.simulatePayment({ orderId: mine.orderId });
      const theirPayment = h.gateway.simulatePayment({ orderId: theirs.orderId });
      const mineVerified = await verify(mine.user, mine.orderId, myPayment.id);
      expect(mineVerified.status).toBe(200);
      await verify(theirs.user, theirs.orderId, theirPayment.id);

      const response = await h.request().get('/api/payments/me').set(bearer(mine.user));

      const page = envelopeData<Paginated<PaymentDto>>(response.body);
      expect(page.total).toBe(1);
      expect(page.items[0]).toMatchObject({
        razorpayOrderId: mine.orderId,
        razorpayPaymentId: myPayment.id,
        status: PAYMENT_STATUS.CAPTURED,
        amount: 49_900,
      });
      const stored = await PaymentModel.findOne({ razorpayPaymentId: myPayment.id }).lean();
      expect(Object.keys(stored ?? {}).sort()).toEqual(
        [
          '__v',
          '_id',
          'amount',
          'booking',
          'createdAt',
          'currency',
          'errorCode',
          'errorDescription',
          'method',
          'razorpayOrderId',
          'razorpayPaymentId',
          'refundId',
          'status',
          'updatedAt',
          'user',
          'verifiedVia',
        ].sort(),
      );
    });

    it('lets an admin filter all payments and refuses users', async () => {
      const booked = await h.bookWithOrder();
      const payment = h.gateway.simulatePayment({ orderId: booked.orderId });
      await verify(booked.user, booked.orderId, payment.id);
      const admin = await h.createUser({ role: 'admin' });

      const filtered = await h
        .request()
        .get(`/api/admin/payments?status=captured&orderId=${booked.orderId}`)
        .set(bearer(admin));
      const none = await h.request().get('/api/admin/payments?status=failed').set(bearer(admin));

      expect(envelopeData<Paginated<PaymentDto>>(filtered.body).total).toBe(1);
      expect(envelopeData<Paginated<PaymentDto>>(none.body).total).toBe(0);
      await h.request().get('/api/admin/payments').set(bearer(booked.user)).expect(403);
    });
  });
});
