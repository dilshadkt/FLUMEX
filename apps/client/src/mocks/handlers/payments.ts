import {
  BOOKING_STATUS,
  createOrderSchema,
  ERROR_CODE,
  myPaymentsQuerySchema,
  PAYMENT_STATUS,
  PAYMENT_VERIFIED_VIA,
  paymentFailureSchema,
  verifyPaymentSchema,
  type CreateOrderResponse,
} from '@app/shared';
import { MOCK_CONFIG } from '../config';
import { db, type MockUser } from '../db';
import { toBookingDto, toPaymentDto } from '../dto';
import {
  MockApiError,
  ok,
  paginate,
  parseInput,
  readJson,
  readQuery,
  requireUser,
  route,
} from '../http';
import { objectId, razorpayStyleId } from '../ids';
import { confirmPayment, recordFailedAttempt } from '../logic';
import {
  isValidMockSignature,
  MOCK_RAZORPAY_KEY_ID,
  SLOW_PAYMENT_MARKER,
} from '../razorpaySimulator';
import { findOwnBooking } from './bookings';

function findOwnBookingByOrder(user: MockUser, orderId: string) {
  const booking = db.bookings.find(
    (candidate) => candidate.razorpayOrderId === orderId && candidate.userId === user.id,
  );
  if (!booking) throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Order not found');
  return booking;
}

export const paymentHandlers = [
  route('post', '/payments/orders', async ({ request }) => {
    const user = requireUser(request);
    const { bookingId } = parseInput(createOrderSchema, await readJson(request));
    const booking = findOwnBooking(user, bookingId);

    if (booking.status === BOOKING_STATUS.EXPIRED) {
      throw new MockApiError(
        ERROR_CODE.BOOKING_EXPIRED,
        'Your seat hold has expired. Please book again.',
      );
    }
    if (booking.status !== BOOKING_STATUS.PENDING) {
      throw new MockApiError(ERROR_CODE.BOOKING_NOT_PAYABLE, 'This booking can no longer be paid');
    }

    // Idempotent: one Razorpay order per booking; it accepts several payment attempts.
    booking.razorpayOrderId ??= razorpayStyleId('order');
    const response: CreateOrderResponse = {
      orderId: booking.razorpayOrderId,
      amount: booking.amount,
      currency: booking.currency,
      keyId: MOCK_RAZORPAY_KEY_ID,
      booking: toBookingDto(booking),
      prefill: { name: user.name, email: user.email },
    };
    return ok(response);
  }),

  route('post', '/payments/verify', async ({ request }) => {
    const user = requireUser(request);
    const input = parseInput(verifyPaymentSchema, await readJson(request));
    const booking = findOwnBookingByOrder(user, input.razorpay_order_id);

    const valid = await isValidMockSignature(
      input.razorpay_order_id,
      input.razorpay_payment_id,
      input.razorpay_signature,
    );
    if (!valid) {
      throw new MockApiError(
        ERROR_CODE.PAYMENT_VERIFICATION_FAILED,
        'Payment signature is invalid',
      );
    }

    if (input.razorpay_payment_id.startsWith(`pay_${SLOW_PAYMENT_MARKER}`)) {
      // Simulates a payment Razorpay has not finished capturing: verify cannot confirm it yet,
      // and a webhook confirms it a few seconds later (the client polls meanwhile).
      const nowIso = new Date().toISOString();
      if (!db.payments.some((payment) => payment.razorpayPaymentId === input.razorpay_payment_id)) {
        db.payments.push({
          id: objectId(),
          bookingId: booking.id,
          userId: user.id,
          razorpayOrderId: input.razorpay_order_id,
          razorpayPaymentId: input.razorpay_payment_id,
          amount: booking.amount,
          currency: booking.currency,
          status: PAYMENT_STATUS.AUTHORIZED,
          method: 'card',
          errorCode: null,
          errorDescription: null,
          verifiedVia: null,
          refundId: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        db.pendingWebhooks.push({
          orderId: input.razorpay_order_id,
          paymentId: input.razorpay_payment_id,
          deliverAt: new Date(Date.now() + MOCK_CONFIG.SLOW_WEBHOOK_DELAY_MS).toISOString(),
        });
      }
      return ok(toBookingDto(booking));
    }

    confirmPayment(
      input.razorpay_order_id,
      input.razorpay_payment_id,
      PAYMENT_VERIFIED_VIA.CHECKOUT,
    );
    return ok(toBookingDto(booking));
  }),

  route('post', '/payments/failure', async ({ request }) => {
    const user = requireUser(request);
    const input = parseInput(paymentFailureSchema, await readJson(request));
    const booking = findOwnBookingByOrder(user, input.razorpay_order_id);
    // The real endpoint only records the attempt; counting it is the `payment.failed` webhook's
    // job. Mock mode has no webhooks, so it does both here.
    recordFailedAttempt(booking, input.razorpay_payment_id, input.code, input.description);
    return ok(null);
  }),

  route('get', '/payments/me', ({ request }) => {
    const user = requireUser(request);
    const query = parseInput(myPaymentsQuerySchema, readQuery(request));
    const payments = db.payments
      .filter((payment) => payment.userId === user.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toPaymentDto);
    return ok(paginate(payments, query.page, query.limit));
  }),
];
