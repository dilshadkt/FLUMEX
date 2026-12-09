import { razorpayStyleId } from './ids';

/**
 * Stand-ins for Razorpay in mock mode. The simulated Checkout signs payments with this secret
 * exactly as Razorpay does (HMAC-SHA256 of "order_id|payment_id"), and the mock verify handler
 * checks it, so the client exercises the same signature path as with the real server.
 */
export const MOCK_RAZORPAY_KEY_ID = 'rzp_test_mockmodekey01';
const MOCK_RAZORPAY_KEY_SECRET = 'mock_mode_key_secret_not_a_real_secret';

/** Payment ids with this marker are "captured" but confirmed later by a simulated webhook. */
export const SLOW_PAYMENT_MARKER = 'SLOW';

export function createMockPaymentId(marker = ''): string {
  return razorpayStyleId('pay', marker);
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

export function signMockPayment(orderId: string, paymentId: string): Promise<string> {
  return hmacSha256Hex(`${orderId}|${paymentId}`, MOCK_RAZORPAY_KEY_SECRET);
}

export async function isValidMockSignature(
  orderId: string,
  paymentId: string,
  signature: string,
): Promise<boolean> {
  return (await signMockPayment(orderId, paymentId)) === signature;
}
