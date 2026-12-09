import type { BookingDto, MyBookingsQuery } from '@app/shared';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { courseKeys } from '@/features/courses/queryKeys';
import { bookingsApi } from './api';
import { bookingKeys } from './queryKeys';

export function useMyBookings(query: MyBookingsQuery, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: bookingKeys.list(query),
    queryFn: () => bookingsApi.listMine(query),
    placeholderData: keepPreviousData,
    enabled: options.enabled,
  });
}

export function useBooking(
  id: string,
  options: {
    refetchInterval?: number | false | ((booking: BookingDto | undefined) => number | false);
  } = {},
) {
  const { refetchInterval } = options;
  return useQuery({
    queryKey: bookingKeys.detail(id),
    queryFn: () => bookingsApi.get(id),
    refetchInterval:
      typeof refetchInterval === 'function'
        ? (query) => refetchInterval(query.state.data)
        : refetchInterval,
  });
}

/** After any change to a booking: store the fresh copy and refresh lists and seat counts. */
export function syncBookingCaches(queryClient: QueryClient, booking: BookingDto): void {
  queryClient.setQueryData(bookingKeys.detail(booking.id), booking);
  void queryClient.invalidateQueries({ queryKey: bookingKeys.lists() });
  void queryClient.invalidateQueries({ queryKey: courseKeys.all });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => bookingsApi.create(courseId),
    onSuccess: (booking) => {
      syncBookingCaches(queryClient, booking);
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: (booking) => {
      syncBookingCaches(queryClient, booking);
    },
  });
}
