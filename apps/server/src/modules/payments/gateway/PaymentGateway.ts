/** Payment statuses as the gateway reports them (Razorpay's vocabulary). */
export const GATEWAY_PAYMENT_STATUS = {
  CREATED: 'created',
  AUTHORIZED: 'authorized',
  CAPTURED: 'captured',
  REFUNDED: 'refunded',
  FAILED: 'failed',
} as const;

export type GatewayPaymentStatus =
  (typeof GATEWAY_PAYMENT_STATUS)[keyof typeof GATEWAY_PAYMENT_STATUS];

export const GATEWAY_REFUND_STATUS = {
  PENDING: 'pending',
  PROCESSED: 'processed',
  FAILED: 'failed',
} as const;

export type GatewayRefundStatus =
  (typeof GATEWAY_REFUND_STATUS)[keyof typeof GATEWAY_REFUND_STATUS];

/** Only the fields the app uses. Nothing else from a gateway response is kept. */
export interface GatewayOrder {
  id: string;
  /** Integer paise. */
  amount: number;
  currency: string;
}

export interface GatewayPayment {
  id: string;
  orderId: string | null;
  /** Integer paise. */
  amount: number;
  currency: string;
  status: GatewayPaymentStatus;
  /** `card`, `upi`, … — the kind of instrument, never its details. */
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

export interface GatewayRefund {
  id: string;
  paymentId: string;
  amount: number;
  status: GatewayRefundStatus;
}

export interface CreateOrderInput {
  amount: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}

/** The payment provider as the app sees it. Swapped for a fake in tests. */
export interface PaymentGateway {
  createOrder(input: CreateOrderInput): Promise<GatewayOrder>;
  fetchPayment(paymentId: string): Promise<GatewayPayment>;
  fetchOrderPayments(orderId: string): Promise<GatewayPayment[]>;
  capturePayment(paymentId: string, amount: number, currency: string): Promise<GatewayPayment>;
  /** Without `amount` the whole payment is refunded. */
  refundPayment(paymentId: string, amount?: number): Promise<GatewayRefund>;
}

/** A failed gateway call, with the provider's own error shape reduced to a message. */
export class GatewayError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null = null,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'GatewayError';
  }
}
