import type { AdminBookingDto, AdminBookingsQuery, Paginated } from '@app/shared';
import { getData, toQueryParams } from '@/lib/apiClient';

export const adminBookingsApi = {
  list: (query: AdminBookingsQuery) =>
    getData<Paginated<AdminBookingDto>>('/admin/bookings', { params: toQueryParams(query) }),
};
