import { BOOKING_STATUS, ERROR_CODE, type BookingDto, type CreateOrderResponse } from '@app/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/lib/apiError';
import { makeBooking, makeRecordedBooking } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import type { CheckoutResult } from '../checkout/CheckoutGateway';
import { CheckoutPage } from './CheckoutPage';

const mocks = vi.hoisted(() => ({
  getBooking: vi.fn(),
  createOrder: vi.fn(),
  verify: vi.fn(),
  reportFailure: vi.fn(),
  openCheckout: vi.fn(),
}));

vi.mock('@/features/bookings/api', () => ({
  bookingsApi: { get: mocks.getBooking },
}));
vi.mock('../api', () => ({
  paymentsApi: {
    createOrder: mocks.createOrder,
    verify: mocks.verify,
    reportFailure: mocks.reportFailure,
    listMine: vi.fn(),
  },
}));
vi.mock('../checkout/getCheckoutGateway', () => ({
  getCheckoutGateway: () => Promise.resolve({ open: mocks.openCheckout }),
}));

const PAID: CheckoutResult = {
  kind: 'success',
  razorpay_order_id: 'order_Test1',
  razorpay_payment_id: 'pay_Test1',
  razorpay_signature: 'sig',
};

function orderFor(booking: BookingDto): CreateOrderResponse {
  return {
    orderId: 'order_Test1',
    amount: booking.amount,
    currency: booking.currency,
    keyId: 'rzp_test_key',
    booking,
    prefill: { name: 'Alice Test', email: 'alice@example.com' },
  };
}

function renderCheckout() {
  return renderWithProviders(<CheckoutPage />, {
    path: '/checkout/booking1',
    route: '/checkout/:bookingId',
  });
}

async function clickPay() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /^Pay/ }));
}

describe('CheckoutPage', () => {
  let pending: BookingDto;
  let confirmed: BookingDto;

  beforeEach(() => {
    vi.clearAllMocks();
    pending = makeBooking();
    confirmed = {
      ...pending,
      status: BOOKING_STATUS.CONFIRMED,
      confirmedAt: new Date().toISOString(),
    };
    mocks.getBooking.mockResolvedValue(pending);
    mocks.createOrder.mockResolvedValue(orderFor(pending));
    mocks.reportFailure.mockResolvedValue(null);
  });

  it('shows the booking, the amount and the hold countdown while it is pending', async () => {
    renderCheckout();

    expect(await screen.findByRole('link', { name: 'React in Depth' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Pay ₹499/ })).toBeEnabled();
    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(screen.queryByText('Booking confirmed')).not.toBeInTheDocument();
  });

  it('says "Booking confirmed" only once the server reports the booking confirmed', async () => {
    let finishVerify: (booking: BookingDto) => void = () => undefined;
    mocks.openCheckout.mockResolvedValue(PAID);
    mocks.verify.mockReturnValue(
      new Promise<BookingDto>((resolve) => {
        finishVerify = resolve;
      }),
    );
    renderCheckout();

    await clickPay();

    // Razorpay's callback has fired, but the server has not answered yet: not confirmed.
    expect(await screen.findByText('Verifying your payment…')).toBeInTheDocument();
    expect(screen.queryByText('Booking confirmed')).not.toBeInTheDocument();
    expect(mocks.verify).toHaveBeenCalledWith({
      razorpay_order_id: 'order_Test1',
      razorpay_payment_id: 'pay_Test1',
      razorpay_signature: 'sig',
    });

    finishVerify(confirmed);

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument();
  });

  it('does not say confirmed when verify returns a booking that is still pending', async () => {
    mocks.openCheckout.mockResolvedValue(PAID);
    mocks.verify.mockResolvedValue(pending); // captured at Razorpay, webhook not here yet
    renderCheckout();

    await clickPay();

    expect(await screen.findByText('Confirming your payment…')).toBeInTheDocument();
    expect(screen.queryByText('Booking confirmed')).not.toBeInTheDocument();
  });

  it('polls the booking when the verify call is lost, and confirms when the server does', async () => {
    mocks.openCheckout.mockResolvedValue(PAID);
    mocks.verify.mockRejectedValue(
      new ApiClientError({ code: ERROR_CODE.INTERNAL_ERROR, message: 'offline', status: 0 }),
    );
    // Calls: initial load, the refresh right after the failed verify, then the 2 s poll.
    let reads = 0;
    mocks.getBooking.mockImplementation(() => {
      reads += 1;
      return Promise.resolve(reads >= 3 ? confirmed : pending);
    });
    renderCheckout();

    await clickPay();

    expect(await screen.findByText('Confirming your payment…')).toBeInTheDocument();
    expect(screen.queryByText('Booking confirmed')).not.toBeInTheDocument();

    expect(await screen.findByText('Booking confirmed', {}, { timeout: 6000 })).toBeInTheDocument();
    expect(reads).toBeGreaterThanOrEqual(3);
  });

  it('shows a rejected verification as an error and lets the user retry', async () => {
    mocks.openCheckout.mockResolvedValue(PAID);
    mocks.verify.mockRejectedValue(
      new ApiClientError({
        code: ERROR_CODE.PAYMENT_VERIFICATION_FAILED,
        message: 'The payment could not be verified',
        status: 400,
      }),
    );
    renderCheckout();

    await clickPay();

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(screen.queryByText('Booking confirmed')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Try again/ })).toBeEnabled();
  });

  it('reports a failed payment, shows why, and offers a retry', async () => {
    mocks.openCheckout.mockResolvedValue({
      kind: 'failed',
      code: 'BAD_REQUEST_ERROR',
      description: 'Card was declined',
      razorpay_payment_id: 'pay_Failed1',
    } satisfies CheckoutResult);
    renderCheckout();

    await clickPay();

    expect(await screen.findByText('Payment failed')).toBeInTheDocument();
    expect(screen.getByText(/Card was declined/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Try again/ })).toBeEnabled();
    expect(mocks.verify).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(mocks.reportFailure).toHaveBeenCalledWith({
        razorpay_order_id: 'order_Test1',
        razorpay_payment_id: 'pay_Failed1',
        code: 'BAD_REQUEST_ERROR',
        description: 'Card was declined',
      });
    });
  });

  it('treats a closed payment window as "no payment made" and does not report a failure', async () => {
    mocks.openCheckout.mockResolvedValue({ kind: 'dismissed' } satisfies CheckoutResult);
    renderCheckout();

    await clickPay();

    expect(await screen.findByText('Payment window closed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Try again/ })).toBeEnabled();
    expect(mocks.reportFailure).not.toHaveBeenCalled();
    expect(mocks.verify).not.toHaveBeenCalled();
  });

  it('opens the payment window once when Pay is double-clicked', async () => {
    mocks.openCheckout.mockImplementation(() => new Promise(() => undefined));
    renderCheckout();

    const user = userEvent.setup();
    await user.dblClick(await screen.findByRole('button', { name: /^Pay/ }));

    await screen.findByText('Complete the payment in the Razorpay window…');
    expect(mocks.createOrder).toHaveBeenCalledTimes(1);
    expect(mocks.openCheckout).toHaveBeenCalledTimes(1);
  });

  it('passes the server order (amount, key id, prefill) to Checkout, not values of its own', async () => {
    mocks.openCheckout.mockResolvedValue({ kind: 'dismissed' } satisfies CheckoutResult);
    renderCheckout();

    await clickPay();

    await waitFor(() => {
      expect(mocks.openCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order_Test1',
          amount: 49_900,
          currency: 'INR',
          keyId: 'rzp_test_key',
          prefill: { name: 'Alice Test', email: 'alice@example.com' },
        }),
      );
    });
  });

  it('shows an already confirmed booking as confirmed, with no Pay button', async () => {
    mocks.getBooking.mockResolvedValue(confirmed);
    renderCheckout();

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument();
  });

  it('unlocks a paid recorded course with a way to watch it, and no seat details', async () => {
    mocks.getBooking.mockResolvedValue(
      makeRecordedBooking({
        status: BOOKING_STATUS.CONFIRMED,
        confirmedAt: new Date().toISOString(),
      }),
    );
    renderCheckout();

    expect(await screen.findByText('Course unlocked')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Watch now' })).toHaveAttribute(
      'href',
      '/learn/react-in-depth',
    );
    expect(screen.getByText('Recorded video · watch anytime')).toBeInTheDocument();
    expect(screen.queryByText('Seats')).not.toBeInTheDocument();
  });

  it('shows the expired state, with a way to book again, once the hold has run out', async () => {
    mocks.getBooking.mockResolvedValue(
      makeBooking({ expiresAt: new Date(Date.now() - 1000).toISOString() }),
    );
    renderCheckout();

    expect(await screen.findByText('Your seat hold expired')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book again' })).toHaveAttribute(
      'href',
      '/courses/react-in-depth',
    );
    expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument();
  });

  it('shows not found for a booking that is not the user’s', async () => {
    mocks.getBooking.mockRejectedValue(
      new ApiClientError({ code: ERROR_CODE.NOT_FOUND, message: 'Booking not found', status: 404 }),
    );
    renderCheckout();

    expect(await screen.findByText('Booking not found')).toBeInTheDocument();
  });
});
