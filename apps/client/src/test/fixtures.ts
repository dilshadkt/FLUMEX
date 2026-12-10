import { BOOKING_STATUS, type BookingDto } from '@app/shared';

const MINUTE_MS = 60_000;

/**
 * A pending booking on a live workshop (seats, a date and a place) whose hold ends `holdMinutes` from now (the page counts down in real time). */
export function makeBooking(overrides: Partial<BookingDto> = {}, holdMinutes = 10): BookingDto {
  return {
    id: 'booking1',
    course: {
      id: 'course1',
      title: 'React in Depth',
      slug: 'react-in-depth',
      type: 'workshop',
      startDate: '2031-07-01T09:00:00.000Z',
      endDate: null,
      location: 'Online',
      instructor: 'Priya Raman',
      thumbnailUrl: null,
    },
    status: BOOKING_STATUS.PENDING,
    amount: 49_900,
    currency: 'INR',
    expiresAt: new Date(Date.now() + holdMinutes * MINUTE_MS).toISOString(),
    razorpayOrderId: null,
    paymentAttempts: 0,
    confirmedAt: null,
    cancelledAt: null,
    statusHistory: [],
    createdAt: '2031-06-01T10:00:00.000Z',
    updatedAt: '2031-06-01T10:00:00.000Z',
    ...overrides,
  };
}

/** The same booking, for a recorded course: no date or place, watched once paid. */
export function makeRecordedBooking(
  overrides: Partial<BookingDto> = {},
  holdMinutes = 10,
): BookingDto {
  const booking = makeBooking(overrides, holdMinutes);
  return {
    ...booking,
    course: { ...booking.course, type: 'course', startDate: null, endDate: null, location: null },
  };
}
