import type { AdminBookingsQuery } from '@app/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { adminBookingsApi } from './api';

export const adminBookingKeys = {
  all: ['admin', 'bookings'] as const,
  list: (query: AdminBookingsQuery) => [...adminBookingKeys.all, 'list', query] as const,
};

export function useAdminBookings(query: AdminBookingsQuery) {
  return useQuery({
    queryKey: adminBookingKeys.list(query),
    queryFn: () => adminBookingsApi.list(query),
    placeholderData: keepPreviousData,
  });
}
