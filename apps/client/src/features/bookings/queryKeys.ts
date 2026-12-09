import type { MyBookingsQuery } from '@app/shared';

export const bookingKeys = {
  all: ['bookings'] as const,
  lists: () => [...bookingKeys.all, 'mine'] as const,
  list: (query: MyBookingsQuery) => [...bookingKeys.lists(), query] as const,
  details: () => [...bookingKeys.all, 'detail'] as const,
  detail: (id: string) => [...bookingKeys.details(), id] as const,
};
