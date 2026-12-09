import type { BookingDto, MyBookingsQuery, Paginated } from '@app/shared';
import { getData, postData, toQueryParams } from '@/lib/apiClient';

export const bookingsApi = {
  /** 201 with a new pending booking, or 200 with the caller's existing pending one. */
  create: (courseId: string) => postData<BookingDto>('/bookings', { courseId }),
  listMine: (query: MyBookingsQuery) =>
    getData<Paginated<BookingDto>>('/bookings/me', { params: toQueryParams(query) }),
  get: (id: string) => getData<BookingDto>(`/bookings/${id}`),
  cancel: (id: string) => postData<BookingDto>(`/bookings/${id}/cancel`),
};
