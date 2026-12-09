import { ERROR_CODE, type BookingDto } from '@app/shared';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { useBooking } from '@/features/bookings/hooks';
import { formatMoney } from '@/lib/format';
import { toApiClientError } from '@/lib/apiError';
import { useNow } from '@/lib/hooks/useNow';
import { useCreateOrder, useReportPaymentFailure, useVerifyPayment } from '../hooks';
import {
  canStartPayment,
  checkoutReducer,
  INITIAL_CHECKOUT_FLOW,
  resolveCheckoutView,
  type CheckoutView,
} from './checkoutMachine';
import { getCheckoutGateway } from './getCheckoutGateway';

/** While confirming, ask the server every 2 s for up to 60 s. */
export const CONFIRM_POLL_INTERVAL_MS = 2000;
export const CONFIRM_POLL_TIMEOUT_MS = 60_000;

const DEFAULT_FAILURE_MESSAGE = 'The payment did not go through. No money was taken.';
const CHECKOUT_UNAVAILABLE_MESSAGE =
  'The payment window could not be opened. Check your connection and try again.';
const VERIFY_REJECTED_MESSAGE =
  'We could not verify this payment. If you were charged, it will be confirmed or refunded automatically.';

export interface UseCheckoutResult {
  bookingQuery: ReturnType<typeof useBooking>;
  view: CheckoutView | null;
  pay: () => void;
  isPayDisabled: boolean;
  refreshBooking: () => void;
}

export function useCheckout(bookingId: string): UseCheckoutResult {
  const [flow, dispatch] = useReducer(checkoutReducer, INITIAL_CHECKOUT_FLOW);
  const now = useNow(1000);
  const inFlight = useRef(false);

  const isConfirming = flow.status === 'confirming';
  const bookingQuery = useBooking(bookingId, {
    refetchInterval: (booking) =>
      isConfirming && booking?.status !== 'confirmed' ? CONFIRM_POLL_INTERVAL_MS : false,
  });
  const booking = bookingQuery.data;
  const { refetch } = bookingQuery;

  const createOrder = useCreateOrder();
  const verifyPayment = useVerifyPayment();
  const reportFailure = useReportPaymentFailure();

  useEffect(() => {
    if (!isConfirming) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'POLL_TIMED_OUT' });
    }, CONFIRM_POLL_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isConfirming]);

  const view = booking ? resolveCheckoutView(flow, booking, now) : null;

  const refreshBooking = useCallback(() => {
    void refetch();
  }, [refetch]);

  const runPayment = async (current: BookingDto) => {
    dispatch({ type: 'PAY' });

    let order;
    try {
      order = await createOrder.mutateAsync(current.id);
    } catch (error) {
      const apiError = toApiClientError(error);
      if (
        apiError.code === ERROR_CODE.BOOKING_EXPIRED ||
        apiError.code === ERROR_CODE.BOOKING_NOT_PAYABLE
      ) {
        refreshBooking();
      }
      dispatch({ type: 'ORDER_FAILED', message: apiError.message });
      return;
    }
    dispatch({ type: 'ORDER_CREATED' });

    let result;
    try {
      const gateway = await getCheckoutGateway();
      result = await gateway.open({
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        keyId: order.keyId,
        prefill: order.prefill,
        description: `${order.booking.course.title} · ${formatMoney(order.amount, order.currency)}`,
      });
    } catch {
      dispatch({ type: 'ORDER_FAILED', message: CHECKOUT_UNAVAILABLE_MESSAGE });
      return;
    }

    switch (result.kind) {
      case 'dismissed':
        dispatch({ type: 'CHECKOUT_DISMISSED' });
        return;

      case 'failed':
        dispatch({
          type: 'CHECKOUT_FAILED',
          message: result.description ?? DEFAULT_FAILURE_MESSAGE,
        });
        // Best effort and not awaited: the webhook reports the failure to the server as well,
        // and the user's retry must not wait for it. The booking is refetched afterwards
        // because the server fails it once the attempt limit is reached.
        reportFailure.mutate(
          {
            razorpay_order_id: order.orderId,
            razorpay_payment_id: result.razorpay_payment_id,
            code: result.code,
            description: result.description,
          },
          { onSettled: refreshBooking },
        );
        return;

      case 'success':
        dispatch({ type: 'CHECKOUT_SUCCEEDED' });
        try {
          const verified = await verifyPayment.mutateAsync({
            razorpay_order_id: result.razorpay_order_id,
            razorpay_payment_id: result.razorpay_payment_id,
            razorpay_signature: result.razorpay_signature,
          });
          dispatch({ type: 'VERIFIED', bookingStatus: verified.status });
        } catch (error) {
          const apiError = toApiClientError(error);
          // No answer or a 5xx: the payment may well have succeeded, so poll the booking.
          if (apiError.isInconclusive) dispatch({ type: 'VERIFY_INCONCLUSIVE' });
          else dispatch({ type: 'VERIFY_REJECTED', message: VERIFY_REJECTED_MESSAGE });
          refreshBooking();
        }
        return;
    }
  };

  const pay = () => {
    if (!booking || !view || !canStartPayment(view) || inFlight.current) return;
    inFlight.current = true;
    void runPayment(booking).finally(() => {
      inFlight.current = false;
    });
  };

  const isPayDisabled = !view || !canStartPayment(view);

  return { bookingQuery, view, pay, isPayDisabled, refreshBooking };
}
