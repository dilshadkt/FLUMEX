import { model, Schema } from 'mongoose';

export const WEBHOOK_EVENT_STATUS = {
  PROCESSING: 'processing',
  PROCESSED: 'processed',
  FAILED: 'failed',
} as const;

export type WebhookEventStatus = (typeof WEBHOOK_EVENT_STATUS)[keyof typeof WEBHOOK_EVENT_STATUS];

/** One delivery of one Razorpay event. The raw payload is deliberately not stored. */
export interface WebhookEventRecord {
  /** Razorpay's `x-razorpay-event-id`: identical for every redelivery of the same event. */
  eventId: string;
  event: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: WebhookEventStatus;
  attempts: number;
  error: string | null;
  receivedAt: Date;
  processedAt: Date | null;
}

const webhookEventSchema = new Schema<WebhookEventRecord>({
  eventId: { type: String, required: true },
  event: { type: String, required: true },
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  status: {
    type: String,
    enum: Object.values(WEBHOOK_EVENT_STATUS),
    required: true,
    default: WEBHOOK_EVENT_STATUS.PROCESSING,
  },
  attempts: { type: Number, required: true, default: 1, min: 1 },
  error: { type: String, default: null },
  receivedAt: { type: Date, required: true },
  processedAt: { type: Date, default: null },
});

/** The first layer of webhook idempotency: a second insert of the same event id is rejected. */
webhookEventSchema.index({ eventId: 1 }, { unique: true });
/** Old events are only an audit trail; MongoDB drops them after 30 days. */
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
webhookEventSchema.index({ receivedAt: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });

export const WebhookEventModel = model<WebhookEventRecord>('WebhookEvent', webhookEventSchema);
