export const PAYMENT_STATUS = {
  CREATED: 'created',
  AUTHORIZED: 'authorized',
  CAPTURED: 'captured',
  FAILED: 'failed',
  REFUND_PENDING: 'refund_pending',
  REFUNDED: 'refunded',
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUSES = [
  PAYMENT_STATUS.CREATED,
  PAYMENT_STATUS.AUTHORIZED,
  PAYMENT_STATUS.CAPTURED,
  PAYMENT_STATUS.FAILED,
  PAYMENT_STATUS.REFUND_PENDING,
  PAYMENT_STATUS.REFUNDED,
] as const;

/** Which recovery layer confirmed a payment: verify, webhook or reconciliation. */
export const PAYMENT_VERIFIED_VIA = {
  CHECKOUT: 'checkout',
  WEBHOOK: 'webhook',
  RECONCILIATION: 'reconciliation',
} as const;

export type PaymentVerifiedVia = (typeof PAYMENT_VERIFIED_VIA)[keyof typeof PAYMENT_VERIFIED_VIA];
