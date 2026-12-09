import { loadScript } from '@/lib/loadScript';
import type { CheckoutGateway, CheckoutParams, CheckoutResult } from './CheckoutGateway';

const RAZORPAY_CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
const MERCHANT_NAME = 'Flumex';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    metadata?: { payment_id?: string; order_id?: string };
  };
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  prefill: { name: string; email: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}

interface RazorpayInstance {
  open(): void;
  close(): void;
  on(event: 'payment.failed', callback: (response: RazorpayFailureResponse) => void): void;
}

type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

/** Razorpay Standard Checkout. Its callback is only a hint: the server verifies every payment. */
export const razorpayCheckoutGateway: CheckoutGateway = {
  async open(params: CheckoutParams): Promise<CheckoutResult> {
    await loadScript(RAZORPAY_CHECKOUT_SCRIPT);
    const Razorpay = window.Razorpay;
    if (!Razorpay) throw new Error('Razorpay Checkout did not load');

    return new Promise<CheckoutResult>((resolve) => {
      let settled = false;
      const settle = (result: CheckoutResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const checkout = new Razorpay({
        key: params.keyId,
        amount: params.amount,
        currency: params.currency,
        order_id: params.orderId,
        name: MERCHANT_NAME,
        description: params.description,
        prefill: params.prefill,
        // Copy only the three fields the server needs; nothing else from Checkout is kept.
        handler: (response) => {
          settle({
            kind: 'success',
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            settle({ kind: 'dismissed' });
          },
          confirm_close: true,
        },
      });

      // Close on the first failure so the retry goes through our page (and its hold timer).
      checkout.on('payment.failed', (response) => {
        settle({
          kind: 'failed',
          code: response.error?.code,
          description: response.error?.description,
          razorpay_payment_id: response.error?.metadata?.payment_id,
        });
        checkout.close();
      });

      checkout.open();
    });
  },
};
