import {
  CURRENCIES,
  PAYMENT_STATUS,
  PAYMENT_STATUSES,
  PAYMENT_VERIFIED_VIA,
  type Currency,
  type PaymentStatus,
  type PaymentVerifiedVia,
} from '@app/shared';
import { model, Schema, type Types } from 'mongoose';

/**
 * One Razorpay payment attempt. Only whitelisted fields are kept: never card numbers, CVV,
 * expiry, VPA or the raw gateway payload.
 */
export interface PaymentRecord {
  booking: Types.ObjectId;
  user: Types.ObjectId;
  razorpayOrderId: string;
  /** Absent for an attempt Checkout reported without a payment id. */
  razorpayPaymentId?: string;
  amount: number;
  currency: Currency;
  status: PaymentStatus;
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  verifiedVia: PaymentVerifiedVia | null;
  refundId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentDocumentLean = PaymentRecord & { _id: Types.ObjectId };

const paymentSchema = new Schema<PaymentRecord>(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    razorpayOrderId: { type: String, required: true },
    razorpayPaymentId: { type: String },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: CURRENCIES, required: true },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: PAYMENT_STATUS.CREATED,
    },
    method: { type: String, default: null },
    errorCode: { type: String, default: null },
    errorDescription: { type: String, default: null },
    verifiedVia: {
      type: String,
      enum: [...Object.values(PAYMENT_VERIFIED_VIA), null],
      default: null,
    },
    refundId: { type: String, default: null },
  },
  { timestamps: true },
);

/** Duplicate confirmations of one payment (verify + webhook + reconcile) collapse onto one row. */
paymentSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $exists: true } } },
);
paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ booking: 1 });
paymentSchema.index({ razorpayOrderId: 1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export const PaymentModel = model<PaymentRecord>('Payment', paymentSchema);
