import type {
  BookingDto,
  CreateOrderResponse,
  MyPaymentsQuery,
  Paginated,
  PaymentDto,
  PaymentFailureInput,
  VerifyPaymentInput,
} from '@app/shared';
import { getData, postData, toQueryParams } from '@/lib/apiClient';

export const paymentsApi = {
  /** Idempotent per booking. The amount comes from the server's booking, never from here. */
  createOrder: (bookingId: string) =>
    postData<CreateOrderResponse>('/payments/orders', { bookingId }),
  verify: (input: VerifyPaymentInput) => postData<BookingDto>('/payments/verify', input),
  /** Records a failed attempt; it never changes the booking by itself. */
  reportFailure: (input: PaymentFailureInput) => postData<null>('/payments/failure', input),
  listMine: (query: MyPaymentsQuery) =>
    getData<Paginated<PaymentDto>>('/payments/me', { params: toQueryParams(query) }),
};
