import { ERROR_CODE, PAYMENT_VERIFIED_VIA } from '@app/shared';
import { z } from 'zod';
import type { AppConfig } from '../../config/env';
import type { Logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import type { Clock } from '../../utils/clock';
import { hmacSha256Hex, safeEqual } from '../../utils/crypto';
import { isDuplicateKeyError } from '../../utils/mongoErrors';
import { GATEWAY_REFUND_STATUS } from '../payments/gateway/PaymentGateway';
import type { PaymentSettlementService } from '../payments/paymentSettlement.service';
import {
  WEBHOOK_EVENT_STATUS,
  WebhookEventModel,
  type WebhookEventRecord,
} from './webhookEvent.model';

const WEBHOOK_EVENT = {
  PAYMENT_AUTHORIZED: 'payment.authorized',
  PAYMENT_CAPTURED: 'payment.captured',
  PAYMENT_FAILED: 'payment.failed',
  ORDER_PAID: 'order.paid',
  REFUND_PROCESSED: 'refund.processed',
  REFUND_FAILED: 'refund.failed',
} as const;

const MAX_STORED_ERROR_LENGTH = 500;

/** Only the fields the handlers read; Zod drops everything else (cards, VPA, contact…). */
const webhookBodySchema = z.object({
  event: z.string().min(1),
  payload: z
    .object({
      payment: z
        .object({
          entity: z.object({
            id: z.string(),
            order_id: z.string().nullish(),
            method: z.string().nullish(),
            error_code: z.string().nullish(),
            error_description: z.string().nullish(),
          }),
        })
        .optional(),
      refund: z
        .object({
          entity: z.object({
            id: z.string(),
            payment_id: z.string(),
            status: z.string(),
          }),
        })
        .optional(),
    })
    .default({}),
});

type WebhookBody = z.output<typeof webhookBodySchema>;

export interface WebhookResult {
  /** True when this event id was already handled (or is being handled) and nothing ran. */
  duplicate: boolean;
}

function describeError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, MAX_STORED_ERROR_LENGTH);
}

export function createWebhookService(deps: {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  settlement: PaymentSettlementService;
}) {
  const { config, clock, logger, settlement } = deps;

  function parseBody(rawBody: Buffer): WebhookBody {
    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new AppError(ERROR_CODE.VALIDATION_ERROR, 'The webhook body is not valid JSON');
    }
    const parsed = webhookBodySchema.safeParse(json);
    if (!parsed.success) {
      throw new AppError(ERROR_CODE.VALIDATION_ERROR, 'The webhook body is not a Razorpay event');
    }
    return parsed.data;
  }

  /**
   * Claims the event for this delivery. A new event id is inserted as `processing`; a known
   * one is skipped when already processed or being processed, and taken over only when its
   * earlier run failed (the conditional update lets exactly one redelivery win it).
   */
  async function claimEvent(
    record: Pick<WebhookEventRecord, 'eventId' | 'event' | 'razorpayOrderId' | 'razorpayPaymentId'>,
  ): Promise<boolean> {
    try {
      await WebhookEventModel.create({
        ...record,
        status: WEBHOOK_EVENT_STATUS.PROCESSING,
        attempts: 1,
        receivedAt: clock(),
      });
      return true;
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error;
    }
    const retried = await WebhookEventModel.findOneAndUpdate(
      { eventId: record.eventId, status: WEBHOOK_EVENT_STATUS.FAILED },
      { $set: { status: WEBHOOK_EVENT_STATUS.PROCESSING, error: null }, $inc: { attempts: 1 } },
    ).lean();
    return retried !== null;
  }

  async function handleEvent(body: WebhookBody): Promise<void> {
    const payment = body.payload.payment?.entity;
    const refund = body.payload.refund?.entity;

    // `payment.authorized` shares the confirm path: settlement captures it (when auto-capture
    // is off) and then confirms.
    switch (body.event) {
      case WEBHOOK_EVENT.PAYMENT_CAPTURED:
      case WEBHOOK_EVENT.ORDER_PAID:
      case WEBHOOK_EVENT.PAYMENT_AUTHORIZED: {
        if (!payment?.order_id) return;
        await settlement.confirmPayment({
          orderId: payment.order_id,
          paymentId: payment.id,
          source: PAYMENT_VERIFIED_VIA.WEBHOOK,
        });
        return;
      }
      case WEBHOOK_EVENT.PAYMENT_FAILED: {
        if (!payment?.order_id) return;
        await settlement.recordFailedPayment({
          orderId: payment.order_id,
          paymentId: payment.id,
          method: payment.method,
          errorCode: payment.error_code,
          errorDescription: payment.error_description,
          source: PAYMENT_VERIFIED_VIA.WEBHOOK,
          countAttempt: true,
        });
        return;
      }
      case WEBHOOK_EVENT.REFUND_PROCESSED:
      case WEBHOOK_EVENT.REFUND_FAILED: {
        if (!refund) return;
        await settlement.applyRefundEvent({
          paymentId: refund.payment_id,
          refundId: refund.id,
          status:
            body.event === WEBHOOK_EVENT.REFUND_PROCESSED
              ? GATEWAY_REFUND_STATUS.PROCESSED
              : GATEWAY_REFUND_STATUS.FAILED,
        });
        return;
      }
      default:
        // Acknowledged so Razorpay does not retry events this app does not use.
        logger.debug({ event: body.event }, 'Ignoring webhook event');
    }
  }

  return {
    /**
     * Handles one delivery. The signature covers the exact raw bytes, so it is checked before
     * anything is parsed. Two idempotency layers: the event-id table (one run per event) and the
     * conditional transitions underneath (so even a duplicate that got through changes nothing).
     * A failure marks the event `failed` and throws, so Razorpay redelivers it.
     */
    async receive(input: {
      rawBody: Buffer;
      signature: string | undefined;
      eventId: string | undefined;
    }): Promise<WebhookResult> {
      const expected = hmacSha256Hex(input.rawBody, config.razorpay.webhookSecret);
      if (!input.signature || !safeEqual(expected, input.signature)) {
        logger.warn('Webhook rejected: invalid signature');
        throw new AppError(ERROR_CODE.INVALID_WEBHOOK_SIGNATURE, 'Invalid webhook signature');
      }
      if (!input.eventId) {
        throw new AppError(ERROR_CODE.VALIDATION_ERROR, 'Missing x-razorpay-event-id header');
      }

      const body = parseBody(input.rawBody);
      const eventId = input.eventId;
      const claimed = await claimEvent({
        eventId,
        event: body.event,
        razorpayOrderId: body.payload.payment?.entity.order_id ?? undefined,
        razorpayPaymentId:
          body.payload.payment?.entity.id ?? body.payload.refund?.entity.payment_id,
      });
      if (!claimed) {
        logger.info({ eventId, event: body.event }, 'Duplicate webhook delivery skipped');
        return { duplicate: true };
      }

      try {
        await handleEvent(body);
      } catch (error) {
        logger.error({ err: error, eventId, event: body.event }, 'Webhook processing failed');
        await WebhookEventModel.updateOne(
          { eventId },
          { $set: { status: WEBHOOK_EVENT_STATUS.FAILED, error: describeError(error) } },
        );
        throw new AppError(ERROR_CODE.INTERNAL_ERROR, 'Webhook processing failed', {
          cause: error,
        });
      }
      await WebhookEventModel.updateOne(
        { eventId },
        { $set: { status: WEBHOOK_EVENT_STATUS.PROCESSED, processedAt: clock(), error: null } },
      );
      return { duplicate: false };
    },
  };
}

export type WebhookService = ReturnType<typeof createWebhookService>;
