import type { AdminPaymentsQuery } from '@app/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingKeys } from '@/features/bookings/queryKeys';
import { courseKeys } from '@/features/courses/queryKeys';
import { adminBookingKeys } from '../bookings/hooks';
import { adminCourseKeys } from '../courses/queryKeys';
import { adminPaymentsApi } from './api';

export const adminPaymentKeys = {
  all: ['admin', 'payments'] as const,
  list: (query: AdminPaymentsQuery) => [...adminPaymentKeys.all, 'list', query] as const,
};

export function useAdminPayments(query: AdminPaymentsQuery) {
  return useQuery({
    queryKey: adminPaymentKeys.list(query),
    queryFn: () => adminPaymentsApi.list(query),
    placeholderData: keepPreviousData,
  });
}

/** Reconciliation can confirm, fail or refund bookings, so everything booking-related refreshes. */
export function useReconcile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminPaymentsApi.reconcile(),
    onSuccess: () => {
      for (const queryKey of [
        adminPaymentKeys.all,
        adminBookingKeys.all,
        adminCourseKeys.all,
        bookingKeys.all,
        courseKeys.all,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
