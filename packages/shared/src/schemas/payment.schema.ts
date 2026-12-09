import { z } from 'zod';
import { FIELD_LIMITS } from '../constants/limits';
import { PAYMENT_STATUSES } from '../constants/paymentStatus';
import { objectIdSchema, paginationQuerySchema } from './common.schema';

export const razorpayOrderIdSchema = z
  .string()
  .trim()
  .max(FIELD_LIMITS.RAZORPAY_ID_MAX)
  .regex(/^order_[A-Za-z\d]+$/, { error: 'Invalid order id' });

export const razorpayPaymentIdSchema = z
  .string()
  .trim()
  .max(FIELD_LIMITS.RAZORPAY_ID_MAX)
  .regex(/^pay_[A-Za-z\d]+$/, { error: 'Invalid payment id' });

export const createOrderSchema = z.object({
  bookingId: objectIdSchema,
});

/**
 * The signature is only length-capped here: a wrong value must reach the HMAC check so it
 * is recorded as PAYMENT_VERIFICATION_FAILED rather than rejected as a validation error.
 */
export const verifyPaymentSchema = z.object({
  razorpay_order_id: razorpayOrderIdSchema,
  razorpay_payment_id: razorpayPaymentIdSchema,
  razorpay_signature: z.string().trim().min(1).max(FIELD_LIMITS.RAZORPAY_SIGNATURE_MAX),
});

/** What Checkout's `payment.failed` event reports. Recorded only; it never changes a booking. */
export const paymentFailureSchema = z.object({
  razorpay_order_id: razorpayOrderIdSchema,
  razorpay_payment_id: razorpayPaymentIdSchema.optional(),
  code: z.string().trim().max(FIELD_LIMITS.PAYMENT_ERROR_CODE_MAX).optional(),
  description: z.string().trim().max(FIELD_LIMITS.PAYMENT_ERROR_DESCRIPTION_MAX).optional(),
});

export const myPaymentsQuerySchema = paginationQuerySchema;

export const adminPaymentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(PAYMENT_STATUSES).optional(),
  bookingId: objectIdSchema.optional(),
  orderId: razorpayOrderIdSchema.optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type PaymentFailureInput = z.infer<typeof paymentFailureSchema>;
export type MyPaymentsQuery = z.infer<typeof myPaymentsQuerySchema>;
export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuerySchema>;
