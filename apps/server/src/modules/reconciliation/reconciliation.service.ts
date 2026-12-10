import { BOOKING_STATUS, PAYMENT_VERIFIED_VIA, type ReconciliationSummary } from '@app/shared';
import type { Types } from 'mongoose';
import type { Logger } from '../../config/logger';
import { addDays, type Clock } from '../../utils/clock';
import { BookingModel } from '../bookings/booking.model';
import {
  SETTLEMENT_OUTCOME,
  type PaymentSettlementService,
} from '../payments/paymentSettlement.service';

/** How long after its hold ended an expired booking is still checked for a late payment. */
const EXPIRED_LOOKBACK_DAYS = 2;
const BATCH_SIZE = 100;

interface BookingToCheck {
  _id: Types.ObjectId;
  razorpayOrderId?: string;
}
const MAX_BATCHES_PER_RUN = 5;

export function createReconciliationService(deps: {
  clock: Clock;
  logger: Logger;
  settlement: PaymentSettlementService;
}) {
  const { clock, logger, settlement } = deps;

  return {
    /**
     * The scheduled pull from the gateway: for bookings that have an order but no confirmation
     * (pending, or recently expired) it asks Razorpay what happened and settles it, which also
     * covers the late-payment refund path. Then it retries refunds that never completed.
     * Safe to run from several places at once: every write is idempotent.
     */
    async run(): Promise<ReconciliationSummary> {
      const summary: ReconciliationSummary = {
        checked: 0,
        confirmed: 0,
        refunded: 0,
        failed: 0,
        errors: 0,
      };
      const expiredSince = addDays(clock(), -EXPIRED_LOOKBACK_DAYS);
      let after: Types.ObjectId | null = null;

      for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch += 1) {
        const bookings: BookingToCheck[] = await BookingModel.find(
          {
            razorpayOrderId: { $exists: true },
            $or: [
              { status: BOOKING_STATUS.PENDING },
              { status: BOOKING_STATUS.EXPIRED, expiresAt: { $gte: expiredSince } },
            ],
            ...(after ? { _id: { $gt: after } } : {}),
          },
          { razorpayOrderId: 1 },
        )
          .sort({ _id: 1 })
          .limit(BATCH_SIZE)
          .lean<BookingToCheck[]>();

        for (const booking of bookings) {
          after = booking._id;
          if (!booking.razorpayOrderId) continue;
          summary.checked += 1;
          try {
            const result = await settlement.confirmOrderIfPaid(
              booking.razorpayOrderId,
              PAYMENT_VERIFIED_VIA.RECONCILIATION,
            );
            if (result.outcome === SETTLEMENT_OUTCOME.CONFIRMED) summary.confirmed += 1;
            if (result.outcome === SETTLEMENT_OUTCOME.REFUNDED) summary.refunded += 1;
            summary.failed += result.failedRecorded ?? 0;
          } catch (error) {
            summary.errors += 1;
            logger.error(
              { err: error, bookingId: booking._id.toString() },
              'Reconciliation failed for a booking',
            );
          }
        }
        if (bookings.length < BATCH_SIZE) break;
      }

      try {
        summary.refunded += await settlement.retryPendingRefunds();
      } catch (error) {
        summary.errors += 1;
        logger.error({ err: error }, 'Retrying pending refunds failed');
      }

      logger.info(summary, 'Reconciliation finished');
      return summary;
    },
  };
}

export type ReconciliationService = ReturnType<typeof createReconciliationService>;
