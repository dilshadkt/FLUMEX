import type {
  AdminPaymentDto,
  AdminPaymentsQuery,
  Paginated,
  ReconciliationSummary,
} from '@app/shared';
import { getData, postData, toQueryParams } from '@/lib/apiClient';

export const adminPaymentsApi = {
  list: (query: AdminPaymentsQuery) =>
    getData<Paginated<AdminPaymentDto>>('/admin/payments', { params: toQueryParams(query) }),
  reconcile: () => postData<ReconciliationSummary>('/admin/reconcile'),
};
