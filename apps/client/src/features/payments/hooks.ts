import type { MyPaymentsQuery, PaymentFailureInput, VerifyPaymentInput } from '@app/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingKeys } from '@/features/bookings/queryKeys';
import { syncBookingCaches } from '@/features/bookings/hooks';
import { paymentsApi } from './api';
import { paymentKeys } from './queryKeys';

export function useMyPayments(query: MyPaymentsQuery) {
  return useQuery({
    queryKey: paymentKeys.list(query),
    queryFn: () => paymentsApi.listMine(query),
    placeholderData: keepPreviousData,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => paymentsApi.createOrder(bookingId),
    onSuccess: (order) => {
      queryClient.setQueryData(bookingKeys.detail(order.booking.id), order.booking);
    },
  });
}

export function useVerifyPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: VerifyPaymentInput) => paymentsApi.verify(input),
    onSuccess: (booking) => {
      syncBookingCaches(queryClient, booking);
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}

export function useReportPaymentFailure() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PaymentFailureInput) => paymentsApi.reportFailure(input),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });
}
