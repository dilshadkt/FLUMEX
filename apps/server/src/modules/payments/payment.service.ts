import {
  BOOKING_STATUS,
  ERROR_CODE,
  PAYMENT_VERIFIED_VIA,
  type AdminPaymentDto,
  type AdminPaymentsQuery,
  type BookingDto,
  type CreateOrderResponse,
  type MyPaymentsQuery,
  type Paginated,
  type PaymentDto,
  type PaymentFailureInput,
  type VerifyPaymentInput,
} from '@app/shared';
import type { QueryFilter } from 'mongoose';
import type { AppConfig } from '../../config/env';
import type { Logger } from '../../config/logger';
import type { AuthUser } from '../../types/express';
import { AppError } from '../../utils/AppError';
import type { Clock } from '../../utils/clock';
import { hmacSha256Hex, safeEqual } from '../../utils/crypto';
import { toObjectId } from '../../utils/ids';
import { skipFor, toPaginated } from '../../utils/pagination';
import { BookingModel } from '../bookings/booking.model';
import type { BookingService } from '../bookings/booking.service';
import type { PaymentGateway } from './gateway/PaymentGateway';
import type { PaymentSettlementService } from './paymentSettlement.service';
import {
  PAYMENT_BOOKING_POPULATE,
  toAdminPaymentDto,
  toPaymentDto,
  type AdminPopulatedPayment,
  type PopulatedPayment,
} from './payment.mapper';
import { PaymentModel, type PaymentRecord } from './payment.model';

const USER_SUMMARY_FIELDS = 'name email';
const BOOKING_NOT_FOUND = 'Booking not found';
const SIGNATURE_SEPARATOR = '|';

function notFound(): AppError {
  return new AppError(ERROR_CODE.NOT_FOUND, BOOKING_NOT_FOUND);
}

export function createPaymentService(deps: {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  gateway: PaymentGateway;
  bookingService: BookingService;
  settlement: PaymentSettlementService;
}) {
  const { config, clock, logger, gateway, bookingService, settlement } = deps;

  /** The caller's own booking for an order. Anyone else's is "not found", never "forbidden". */
  async function findOwnBookingByOrder(userId: string, orderId: string) {
    const booking = await BookingModel.findOne(
      { razorpayOrderId: orderId, user: toObjectId(userId) },
      { _id: 1 },
    ).lean();
    if (!booking) throw notFound();
    return booking;
  }

  return {
    /**
     * `POST /payments/orders`. The amount is the booking's price snapshot, never a client
     * value. Idempotent: the first order is kept, and a request that loses the race to save
     * its order returns the winner's.
     */
    async createOrder(caller: AuthUser, bookingId: string): Promise<CreateOrderResponse> {
      const booking = await BookingModel.findOne({
        _id: toObjectId(bookingId),
        user: toObjectId(caller.id),
      }).lean();
      if (!booking) throw notFound();
      if (
        booking.status === BOOKING_STATUS.EXPIRED ||
        (booking.status === BOOKING_STATUS.PENDING && booking.expiresAt <= clock())
      ) {
        throw new AppError(ERROR_CODE.BOOKING_EXPIRED, 'The hold on this booking has expired');
      }
      if (booking.status !== BOOKING_STATUS.PENDING) {
        throw new AppError(ERROR_CODE.BOOKING_NOT_PAYABLE, 'This booking cannot be paid');
      }

      let orderId = booking.razorpayOrderId;
      if (!orderId) {
        const order = await gateway.createOrder({
          amount: booking.amount,
          currency: booking.currency,
          receipt: booking._id.toString(),
          notes: { bookingId: booking._id.toString(), userId: caller.id },
        });
        const saved = await BookingModel.updateOne(
          { _id: booking._id, razorpayOrderId: { $exists: false } },
          { $set: { razorpayOrderId: order.id } },
        );
        if (saved.modifiedCount > 0) {
          orderId = order.id;
        } else {
          // Another request saved its order first; ours stays unused at the gateway.
          const winner = await BookingModel.findById(booking._id, { razorpayOrderId: 1 }).lean();
          orderId = winner?.razorpayOrderId;
        }
      }
      if (!orderId)
        throw new Error(`Booking ${booking._id.toString()} has no order after creating one`);

      return {
        orderId,
        amount: booking.amount,
        currency: booking.currency,
        keyId: config.razorpay.keyId,
        booking: await bookingService.getVisible(caller, bookingId),
        prefill: { name: caller.name, email: caller.email },
      };
    },

    /**
     * `POST /payments/verify`. The Checkout callback is only a claim: the signature must match
     * and the gateway itself must report the payment captured before the booking confirms.
     * Returns the booking as it now stands (still pending if the gateway has no capture yet).
     */
    async verify(caller: AuthUser, input: VerifyPaymentInput): Promise<BookingDto> {
      const orderId = input.razorpay_order_id;
      const paymentId = input.razorpay_payment_id;
      const booking = await findOwnBookingByOrder(caller.id, orderId);

      const expected = hmacSha256Hex(
        `${orderId}${SIGNATURE_SEPARATOR}${paymentId}`,
        config.razorpay.keySecret,
      );
      if (!safeEqual(expected, input.razorpay_signature)) {
        logger.warn({ bookingId: booking._id.toString(), orderId }, 'Payment signature mismatch');
        await settlement.recordFailedPayment({
          orderId,
          errorCode: ERROR_CODE.PAYMENT_VERIFICATION_FAILED,
          errorDescription: 'The payment signature did not match',
          source: PAYMENT_VERIFIED_VIA.CHECKOUT,
          countAttempt: false,
        });
        throw new AppError(
          ERROR_CODE.PAYMENT_VERIFICATION_FAILED,
          'The payment could not be verified',
        );
      }

      await settlement.confirmPayment({
        orderId,
        paymentId,
        source: PAYMENT_VERIFIED_VIA.CHECKOUT,
      });
      return bookingService.getVisible(caller, booking._id.toString());
    },

    /** `POST /payments/failure`: stores what Checkout reported. It never changes the booking. */
    async recordFailure(caller: AuthUser, input: PaymentFailureInput): Promise<void> {
      await findOwnBookingByOrder(caller.id, input.razorpay_order_id);
      await settlement.recordFailedPayment({
        orderId: input.razorpay_order_id,
        paymentId: input.razorpay_payment_id,
        errorCode: input.code,
        errorDescription: input.description,
        source: PAYMENT_VERIFIED_VIA.CHECKOUT,
        countAttempt: false,
      });
    },

    /** The caller's payment attempts, newest first. */
    async listMine(userId: string, query: MyPaymentsQuery): Promise<Paginated<PaymentDto>> {
      const filter: QueryFilter<PaymentRecord> = { user: toObjectId(userId) };
      const [payments, total] = await Promise.all([
        PaymentModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .populate(PAYMENT_BOOKING_POPULATE)
          .lean<PopulatedPayment[]>(),
        PaymentModel.countDocuments(filter),
      ]);
      return toPaginated(payments.map(toPaymentDto), total, query);
    },

    async listForAdmin(query: AdminPaymentsQuery): Promise<Paginated<AdminPaymentDto>> {
      const filter: QueryFilter<PaymentRecord> = {};
      if (query.status) filter.status = query.status;
      if (query.bookingId) filter.booking = toObjectId(query.bookingId);
      if (query.orderId) filter.razorpayOrderId = query.orderId;
      const [payments, total] = await Promise.all([
        PaymentModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .populate(PAYMENT_BOOKING_POPULATE)
          .populate('user', USER_SUMMARY_FIELDS)
          .lean<AdminPopulatedPayment[]>(),
        PaymentModel.countDocuments(filter),
      ]);
      return toPaginated(payments.map(toAdminPaymentDto), total, query);
    },
  };
}

export type PaymentService = ReturnType<typeof createPaymentService>;
