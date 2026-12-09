import type { CheckoutGateway } from './CheckoutGateway';

/**
 * Picks the provider from VITE_USE_MOCKS. The comparison is a build-time constant, so a
 * production build contains only the Razorpay gateway.
 */
export async function getCheckoutGateway(): Promise<CheckoutGateway> {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    return (await import('./mockCheckout')).mockCheckoutGateway;
  }
  return (await import('./razorpayCheckout')).razorpayCheckoutGateway;
}
