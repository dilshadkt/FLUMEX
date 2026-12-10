import {
  BOOKING_STATUS,
  ERROR_CODE,
  FIELD_LIMITS,
  PAYMENT_STATUS,
  type BookingStatus,
  type PaymentStatus,
  type PaymentVerifiedVia,
} from '@app/shared';
import type { Types } from 'mongoose';
import type { AppConfig } from '../../config/env';
import type { Logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import type { Clock } from '../../utils/clock';
import { isDuplicateKeyError } from '../../utils/mongoErrors';
import { withTransaction } from '../../utils/withTransaction';
import { BookingModel, type BookingDocumentLean } from '../bookings/booking.model';
import { transitionBooking } from '../bookings/booking.stateMachine';
import {
  GATEWAY_PAYMENT_STATUS,
  GATEWAY_REFUND_STATUS,
  GatewayError,
  type GatewayPayment,
  type PaymentGateway,
} from './gateway/PaymentGateway';
import { PaymentModel } from './payment.model';

/** Which recovery layer is settling a payment. Verify, webhook and reconciliation all end here. */
export type SettlementSource = PaymentVerifiedVia;

export const SETTLEMENT_OUTCOME = {
  /** The booking is now confirmed by this call. */
  CONFIRMED: 'confirmed',
  /** Someone else (verify, webhook, reconciliation) confirmed it first. */
  ALREADY_CONFIRMED: 'already_confirmed',
  /** A late payment that could not be honoured; it is being refunded. */
  REFUNDED: 'refunded',
  /** Amount or currency differ from the booking: nothing was confirmed. */
  MISMATCH: 'mismatch',
  /** The gateway has no captured payment (yet). */
  NOT_CAPTURED: 'not_captured',
  /** No booking owns this order (for example another app on the same Razorpay account). */
  UNKNOWN_ORDER: 'unknown_order',
} as const;

export type SettlementOutcome = (typeof SETTLEMENT_OUTCOME)[keyof typeof SETTLEMENT_OUTCOME];

export interface SettlementResult {
  outcome: SettlementOutcome;
  bookingId?: string;
  /** Failed attempts newly recorded while looking at an order (reconciliation reports them). */
  failedRecorded?: number;
}

export interface RefundEvent {
  paymentId: string;
  refundId: string;
  status: (typeof GATEWAY_REFUND_STATUS)[keyof typeof GATEWAY_REFUND_STATUS];
}

const PAYMENT_ERROR = {
  AMOUNT_MISMATCH: 'AMOUNT_MISMATCH',
  LATE_PAYMENT: 'LATE_PAYMENT',
  REFUND_FAILED: 'REFUND_FAILED',
} as const;

/** Statuses a payment row may still be moved out of when the gateway reports it captured. */
const OPEN_PAYMENT_STATUSES = [
  PAYMENT_STATUS.CREATED,
  PAYMENT_STATUS.AUTHORIZED,
  PAYMENT_STATUS.FAILED,
];
const REFUND_STATUSES: PaymentStatus[] = [PAYMENT_STATUS.REFUND_PENDING, PAYMENT_STATUS.REFUNDED];
/** Bookings a bad payment may still be failed from. A confirmed booking is never undone here. */
const FAILABLE_BOOKING_STATUSES: BookingStatus[] = [
  BOOKING_STATUS.PENDING,
  BOOKING_STATUS.EXPIRED,
  BOOKING_STATUS.CANCELLED,
];
/** Another request can move the booking between our read and our write; re-read a few times. */
const MAX_CONFIRM_ATTEMPTS = 3;
const REFUND_RETRY_BATCH_SIZE = 50;

type ConfirmStep = 'confirmed' | 'already_confirmed' | 'no_seat' | 'duplicate_active';

function truncate(value: string | null | undefined, max: number): string | null {
  return value ? value.slice(0, max) : null;
}

export function createPaymentSettlementService(deps: {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  gateway: PaymentGateway;
}) {
  const { config, clock, logger, gateway } = deps;

  type PaymentContext = Pick<BookingDocumentLean, '_id' | 'user' | 'amount' | 'currency'>;

  /**
   * Makes sure a Payment row exists for the gateway payment. The unique index on the payment
   * id collapses concurrent creators onto one row; the loser's duplicate-key error is expected.
   */
  async function ensurePaymentRow(
    booking: PaymentContext,
    orderId: string,
    paymentId: string,
    amount: number,
  ): Promise<void> {
    try {
      await PaymentModel.updateOne(
        { razorpayPaymentId: paymentId },
        {
          $setOnInsert: {
            booking: booking._id,
            user: booking.user,
            razorpayOrderId: orderId,
            amount,
            currency: booking.currency,
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
  }

  /** Records what the gateway says about a payment. Never moves a refund state backwards. */
  async function recordGatewayPayment(
    booking: PaymentContext,
    payment: GatewayPayment,
    status: PaymentStatus,
    source: SettlementSource,
    error?: { code: string; description: string },
  ): Promise<void> {
    if (!payment.orderId) throw new Error('A payment without an order cannot be recorded');
    await ensurePaymentRow(booking, payment.orderId, payment.id, payment.amount);
    await PaymentModel.updateOne(
      { razorpayPaymentId: payment.id, status: { $in: OPEN_PAYMENT_STATUSES } },
      {
        $set: {
          status,
          method: payment.method,
          verifiedVia: source,
          errorCode: error?.code ?? null,
          errorDescription: error?.description ?? null,
        },
      },
    );
  }

  /** Captures an authorized payment. A parallel auto-capture makes ours fail, so look again. */
  async function captureAuthorized(payment: GatewayPayment): Promise<GatewayPayment | null> {
    try {
      return await gateway.capturePayment(payment.id, payment.amount, payment.currency);
    } catch (error) {
      if (!(error instanceof GatewayError)) throw error;
      const current = await gateway.fetchPayment(payment.id);
      if (current.status === GATEWAY_PAYMENT_STATUS.CAPTURED) return current;
      throw error;
    }
  }

  /** pending → confirmed, or a late capture (expired/cancelled/failed → confirmed) taking a seat. */
  async function confirmBooking(
    bookingId: Types.ObjectId,
    source: SettlementSource,
  ): Promise<ConfirmStep> {
    for (let attempt = 0; attempt < MAX_CONFIRM_ATTEMPTS; attempt += 1) {
      const current = await BookingModel.findById(bookingId, { status: 1 }).lean();
      if (!current) throw new Error(`Booking ${bookingId.toString()} disappeared`);
      if (current.status === BOOKING_STATUS.CONFIRMED) return 'already_confirmed';

      const isLate = current.status !== BOOKING_STATUS.PENDING;
      try {
        const moved = await withTransaction((session) =>
          transitionBooking({
            bookingId,
            from: current.status,
            to: BOOKING_STATUS.CONFIRMED,
            reason: isLate ? `Late payment captured (was ${current.status})` : 'Payment captured',
            source,
            at: clock(),
            session,
          }),
        );
        if (moved) return 'confirmed';
      } catch (error) {
        if (error instanceof AppError && error.code === ERROR_CODE.SEATS_UNAVAILABLE) {
          return 'no_seat';
        }
        // Re-activating the booking clashes with a newer active booking of the same course.
        if (isDuplicateKeyError(error, 'course')) return 'duplicate_active';
        throw error;
      }
    }
    throw new Error(`Booking ${bookingId.toString()} kept changing while confirming`);
  }

  /** Asks the gateway to refund and records the result. A failed call is retried by reconciliation. */
  async function startRefund(paymentId: string): Promise<boolean> {
    try {
      const refund = await gateway.refundPayment(paymentId);
      const processed = refund.status === GATEWAY_REFUND_STATUS.PROCESSED;
      await PaymentModel.updateOne(
        { razorpayPaymentId: paymentId, status: PAYMENT_STATUS.REFUND_PENDING },
        {
          $set: { refundId: refund.id, ...(processed ? { status: PAYMENT_STATUS.REFUNDED } : {}) },
        },
      );
      return processed;
    } catch (error) {
      logger.error({ err: error, paymentId }, 'Refund request failed; reconciliation will retry');
      return false;
    }
  }

  /**
   * A captured payment the booking cannot honour (no seat left, or the user booked again).
   * The booking is failed and the payment moves to refund_pending in one transaction; only the
   * caller that makes that move asks the gateway for the refund.
   */
  async function refundUnhonouredPayment(
    bookingId: Types.ObjectId,
    paymentId: string,
    reason: string,
    source: SettlementSource,
  ): Promise<void> {
    const claimed = await withTransaction(async (session) => {
      const current = await BookingModel.findById(bookingId, { status: 1 }).session(session).lean();
      if (current && FAILABLE_BOOKING_STATUSES.includes(current.status)) {
        await transitionBooking({
          bookingId,
          from: current.status,
          to: BOOKING_STATUS.FAILED,
          reason,
          source,
          at: clock(),
          session,
        });
      }
      const result = await PaymentModel.updateOne(
        { razorpayPaymentId: paymentId, status: PAYMENT_STATUS.CAPTURED },
        {
          $set: {
            status: PAYMENT_STATUS.REFUND_PENDING,
            errorCode: PAYMENT_ERROR.LATE_PAYMENT,
            errorDescription: truncate(reason, FIELD_LIMITS.PAYMENT_ERROR_DESCRIPTION_MAX),
          },
        },
        { session },
      );
      return result.modifiedCount > 0;
    });
    logger.warn({ bookingId: bookingId.toString(), paymentId, reason }, 'Late payment refunded');
    if (claimed) await startRefund(paymentId);
  }

  /** The gateway took a different amount than the booking: never confirm, flag it for a human. */
  async function rejectMismatch(
    booking: BookingDocumentLean,
    payment: GatewayPayment,
    source: SettlementSource,
  ): Promise<void> {
    const description = `Expected ${booking.amount} ${booking.currency}, gateway has ${payment.amount} ${payment.currency}`;
    await recordGatewayPayment(
      booking,
      payment,
      payment.status === GATEWAY_PAYMENT_STATUS.CAPTURED
        ? PAYMENT_STATUS.CAPTURED
        : PAYMENT_STATUS.AUTHORIZED,
      source,
      { code: PAYMENT_ERROR.AMOUNT_MISMATCH, description },
    );
    await withTransaction(async (session) => {
      const current = await BookingModel.findById(booking._id, { status: 1 })
        .session(session)
        .lean();
      if (!current || !FAILABLE_BOOKING_STATUSES.includes(current.status)) return;
      await transitionBooking({
        bookingId: booking._id,
        from: current.status,
        to: BOOKING_STATUS.FAILED,
        reason: 'Payment amount or currency did not match the booking',
        source,
        at: clock(),
        session,
      });
    });
    logger.error(
      { bookingId: booking._id.toString(), paymentId: payment.id, description },
      'Payment amount mismatch; booking not confirmed',
    );
  }

  /**
   * Counts the booking's failed payments (by payment id, so each is counted once however many
   * times it is reported) and fails the booking once `MAX_PAYMENT_ATTEMPTS` is reached.
   */
  async function syncPaymentAttempts(
    bookingId: Types.ObjectId,
    source: SettlementSource,
  ): Promise<void> {
    const failedCount = await PaymentModel.countDocuments({
      booking: bookingId,
      status: PAYMENT_STATUS.FAILED,
      razorpayPaymentId: { $exists: true },
    });
    await BookingModel.updateOne(
      { _id: bookingId, status: BOOKING_STATUS.PENDING, paymentAttempts: { $lt: failedCount } },
      { $set: { paymentAttempts: failedCount } },
    );
    if (failedCount < config.booking.maxPaymentAttempts) return;

    const failed = await withTransaction((session) =>
      transitionBooking({
        bookingId,
        from: BOOKING_STATUS.PENDING,
        to: BOOKING_STATUS.FAILED,
        reason: `Payment failed ${failedCount} times`,
        source,
        at: clock(),
        session,
        set: { paymentAttempts: failedCount },
      }),
    );
    if (failed) logger.warn({ bookingId: bookingId.toString(), failedCount }, 'Booking failed');
  }

  /**
   * The one place a payment confirms a booking, shared by verify, the webhook and
   * reconciliation. Idempotent: repeating it (or racing it) changes nothing the second time.
   * It trusts only the gateway: the payment is fetched here, never taken from the caller.
   */
  async function confirmPayment(input: {
    orderId: string;
    paymentId: string;
    source: SettlementSource;
  }): Promise<SettlementResult> {
    const { orderId, paymentId, source } = input;
    const booking = await BookingModel.findOne({ razorpayOrderId: orderId }).lean();
    if (!booking) {
      logger.warn({ orderId, paymentId, source }, 'Payment for an order no booking owns');
      return { outcome: SETTLEMENT_OUTCOME.UNKNOWN_ORDER };
    }
    const bookingId = booking._id.toString();

    const known = await PaymentModel.findOne(
      { razorpayPaymentId: paymentId },
      { status: 1 },
    ).lean();
    if (known && REFUND_STATUSES.includes(known.status)) {
      return { outcome: SETTLEMENT_OUTCOME.REFUNDED, bookingId };
    }
    if (known?.status === PAYMENT_STATUS.CAPTURED && booking.status === BOOKING_STATUS.CONFIRMED) {
      return { outcome: SETTLEMENT_OUTCOME.ALREADY_CONFIRMED, bookingId };
    }

    let payment = await gateway.fetchPayment(paymentId);
    if (payment.orderId !== orderId) {
      throw new AppError(
        ERROR_CODE.PAYMENT_VERIFICATION_FAILED,
        'This payment does not belong to the order',
      );
    }
    const isPaid =
      payment.status === GATEWAY_PAYMENT_STATUS.CAPTURED ||
      payment.status === GATEWAY_PAYMENT_STATUS.AUTHORIZED;
    if (!isPaid) return { outcome: SETTLEMENT_OUTCOME.NOT_CAPTURED, bookingId };

    if (payment.amount !== booking.amount || payment.currency !== booking.currency) {
      await rejectMismatch(booking, payment, source);
      return { outcome: SETTLEMENT_OUTCOME.MISMATCH, bookingId };
    }

    if (payment.status === GATEWAY_PAYMENT_STATUS.AUTHORIZED) {
      const captured = await captureAuthorized(payment);
      if (captured?.status !== GATEWAY_PAYMENT_STATUS.CAPTURED) {
        return { outcome: SETTLEMENT_OUTCOME.NOT_CAPTURED, bookingId };
      }
      payment = captured;
    }

    await recordGatewayPayment(booking, payment, PAYMENT_STATUS.CAPTURED, source);
    const step = await confirmBooking(booking._id, source);
    logger.info({ bookingId, paymentId, source, step }, 'Payment settled');

    if (step === 'confirmed') return { outcome: SETTLEMENT_OUTCOME.CONFIRMED, bookingId };
    if (step === 'already_confirmed') {
      return { outcome: SETTLEMENT_OUTCOME.ALREADY_CONFIRMED, bookingId };
    }
    const reason =
      step === 'no_seat'
        ? 'Payment arrived after the hold ended and no seat is left'
        : 'Payment arrived after the hold ended and the user has booked this course again';
    await refundUnhonouredPayment(booking._id, paymentId, reason, source);
    return { outcome: SETTLEMENT_OUTCOME.REFUNDED, bookingId };
  }

  /**
   * Records a failed attempt. Without `countAttempt` it only stores the row (what Checkout
   * reports); webhooks and reconciliation also count it towards `MAX_PAYMENT_ATTEMPTS`.
   * Returns true when this call is the first to record the failure.
   */
  async function recordFailedPayment(input: {
    orderId: string;
    paymentId?: string;
    method?: string | null;
    errorCode?: string | null;
    errorDescription?: string | null;
    source: SettlementSource;
    countAttempt: boolean;
  }): Promise<boolean> {
    const booking = await BookingModel.findOne(
      { razorpayOrderId: input.orderId },
      { user: 1, amount: 1, currency: 1 },
    ).lean();
    if (!booking) return false;

    const details = {
      status: PAYMENT_STATUS.FAILED,
      method: input.method ?? null,
      errorCode: truncate(input.errorCode, FIELD_LIMITS.PAYMENT_ERROR_CODE_MAX),
      errorDescription: truncate(
        input.errorDescription,
        FIELD_LIMITS.PAYMENT_ERROR_DESCRIPTION_MAX,
      ),
    };

    let recorded: boolean;
    if (input.paymentId) {
      await ensurePaymentRow(booking, input.orderId, input.paymentId, booking.amount);
      // Only a payment that is still open can fail; a captured one is never downgraded.
      const result = await PaymentModel.updateOne(
        {
          razorpayPaymentId: input.paymentId,
          status: { $in: [PAYMENT_STATUS.CREATED, PAYMENT_STATUS.AUTHORIZED] },
        },
        { $set: details },
      );
      recorded = result.modifiedCount > 0;
    } else {
      await PaymentModel.create({
        booking: booking._id,
        user: booking.user,
        razorpayOrderId: input.orderId,
        amount: booking.amount,
        currency: booking.currency,
        ...details,
      });
      recorded = true;
    }

    if (input.countAttempt && input.paymentId) await syncPaymentAttempts(booking._id, input.source);
    return recorded;
  }

  return {
    confirmPayment,
    recordFailedPayment,

    /**
     * Looks at what the gateway holds for an order: a captured (or authorized) payment is
     * confirmed, failed ones are recorded. Used by reconciliation and by the expiry job, which
     * must never expire a booking whose payment went through.
     */
    async confirmOrderIfPaid(orderId: string, source: SettlementSource): Promise<SettlementResult> {
      const payments = await gateway.fetchOrderPayments(orderId);
      const paid =
        payments.find((payment) => payment.status === GATEWAY_PAYMENT_STATUS.CAPTURED) ??
        payments.find((payment) => payment.status === GATEWAY_PAYMENT_STATUS.AUTHORIZED);
      if (paid) return confirmPayment({ orderId, paymentId: paid.id, source });

      let failedRecorded = 0;
      for (const failed of payments) {
        if (failed.status !== GATEWAY_PAYMENT_STATUS.FAILED) continue;
        const recorded = await recordFailedPayment({
          orderId,
          paymentId: failed.id,
          method: failed.method,
          errorCode: failed.errorCode,
          errorDescription: failed.errorDescription,
          source,
          countAttempt: true,
        });
        if (recorded) failedRecorded += 1;
      }
      return { outcome: SETTLEMENT_OUTCOME.NOT_CAPTURED, failedRecorded };
    },

    /** `refund.processed` / `refund.failed` from the webhook. Unknown payments are ignored. */
    async applyRefundEvent(event: RefundEvent): Promise<void> {
      if (event.status === GATEWAY_REFUND_STATUS.PROCESSED) {
        await PaymentModel.updateOne(
          { razorpayPaymentId: event.paymentId },
          { $set: { status: PAYMENT_STATUS.REFUNDED, refundId: event.refundId } },
        );
        return;
      }
      if (event.status === GATEWAY_REFUND_STATUS.FAILED) {
        // Clearing the refund id lets reconciliation ask for the refund again.
        await PaymentModel.updateOne(
          { razorpayPaymentId: event.paymentId, status: PAYMENT_STATUS.REFUND_PENDING },
          {
            $set: {
              refundId: null,
              errorCode: PAYMENT_ERROR.REFUND_FAILED,
              errorDescription: 'The refund failed at the gateway and will be retried',
            },
          },
        );
        logger.error({ paymentId: event.paymentId }, 'Refund failed at the gateway');
      }
    },

    /** Refunds that never reached the gateway (it was down) or failed there. Returns how many completed. */
    async retryPendingRefunds(): Promise<number> {
      const pending = await PaymentModel.find(
        {
          status: PAYMENT_STATUS.REFUND_PENDING,
          refundId: null,
          razorpayPaymentId: { $exists: true },
        },
        { razorpayPaymentId: 1 },
      )
        .limit(REFUND_RETRY_BATCH_SIZE)
        .lean();
      let completed = 0;
      for (const payment of pending) {
        if (payment.razorpayPaymentId && (await startRefund(payment.razorpayPaymentId))) {
          completed += 1;
        }
      }
      return completed;
    },
  };
}

export type PaymentSettlementService = ReturnType<typeof createPaymentSettlementService>;
