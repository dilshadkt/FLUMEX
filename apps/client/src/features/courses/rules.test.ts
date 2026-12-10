import { BOOKING_STATUS, type CourseDto } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { sortBySchedule } from '@/features/bookings/rules';
import { makeBooking, makeRecordedBooking } from '@/test/fixtures';
import { getBookingCta, hasStarted, isBookable, seatLevel } from './rules';

const NOW = Date.parse('2031-06-15T10:00:00.000Z');

function makeCourse(overrides: Partial<CourseDto> = {}): CourseDto {
  return {
    id: 'course1',
    title: 'React in Depth',
    slug: 'react-in-depth',
    description: 'A course.',
    type: 'course',
    price: 49_900,
    currency: 'INR',
    startDate: null,
    endDate: null,
    location: null,
    instructor: 'Priya Raman',
    thumbnailUrl: null,
    capacity: null,
    seatsAvailable: null,
    enrolledCount: 12,
    status: 'published',
    createdAt: '2031-01-01T00:00:00.000Z',
    updatedAt: '2031-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const workshop = (overrides: Partial<CourseDto> = {}) =>
  makeCourse({
    type: 'workshop',
    startDate: '2031-07-01T09:00:00.000Z',
    location: 'Online',
    capacity: 20,
    seatsAvailable: 20,
    ...overrides,
  });

describe('recorded courses', () => {
  it('have no seat limit, never start and can always be bought', () => {
    const course = makeCourse();
    expect(seatLevel(course)).toBe('unlimited');
    expect(hasStarted(course, NOW)).toBe(false);
    expect(isBookable(course, NOW)).toBe(true);
    expect(getBookingCta({ course, isSignedIn: true, activeBooking: undefined, now: NOW })).toEqual(
      { kind: 'book' },
    );
  });

  it('offer "watch" once bought, where a workshop says "already booked"', () => {
    const paid = { status: BOOKING_STATUS.CONFIRMED };
    expect(
      getBookingCta({
        course: makeCourse(),
        isSignedIn: true,
        activeBooking: makeRecordedBooking(paid),
        now: NOW,
      }),
    ).toEqual({ kind: 'watch', bookingId: 'booking1' });
    expect(
      getBookingCta({
        course: workshop(),
        isSignedIn: true,
        activeBooking: makeBooking(paid),
        now: NOW,
      }),
    ).toEqual({ kind: 'already_booked', bookingId: 'booking1' });
  });
});

describe('live workshops', () => {
  it('sell out, and close once started', () => {
    expect(seatLevel(workshop({ seatsAvailable: 0 }))).toBe('sold_out');
    expect(seatLevel(workshop({ seatsAvailable: 3 }))).toBe('low');
    const started = workshop({ startDate: '2031-06-01T09:00:00.000Z' });
    expect(hasStarted(started, NOW)).toBe(true);
    expect(isBookable(started, NOW)).toBe(false);
  });
});

describe('sortBySchedule', () => {
  it('lists upcoming sessions, then recorded courses, then past sessions', () => {
    const past = makeBooking({ id: 'past' });
    past.course = { ...past.course, startDate: '2031-05-01T09:00:00.000Z' };
    const upcoming = makeBooking({ id: 'upcoming' });
    const recorded = makeRecordedBooking({ id: 'recorded' });

    const order = sortBySchedule([past, recorded, upcoming], NOW).map((booking) => booking.id);

    expect(order).toEqual(['upcoming', 'recorded', 'past']);
  });
});
