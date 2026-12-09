/**
 * The payment provider as the checkout page sees it. The page depends only on this interface,
 * so Razorpay (real) and the simulator (mock mode) are interchangeable.
 */
export interface CheckoutParams {
  orderId: string;
  /** Integer paise, as returned by the server's order. */
  amount: number;
  currency: string;
  /** Public key id from the server's order response. The client has no Razorpay config. */
  keyId: string;
  prefill: { name: string; email: string };
  description: string;
}

export type CheckoutResult =
  | {
      kind: 'success';
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  | { kind: 'failed'; code?: string; description?: string; razorpay_payment_id?: string }
  | { kind: 'dismissed' };

export interface CheckoutGateway {
  open(params: CheckoutParams): Promise<CheckoutResult>;
}
