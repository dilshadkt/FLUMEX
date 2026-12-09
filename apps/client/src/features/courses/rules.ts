import { BOOKING_STATUS, COURSE_STATUS, type BookingDto, type CourseDto } from '@app/shared';

/** At or below this many seats, cards show "Only N left". */
export const LOW_SEATS_THRESHOLD = 5;

export type SeatLevel = 'sold_out' | 'low' | 'available';

export function seatLevel(course: Pick<CourseDto, 'seatsAvailable'>): SeatLevel {
  if (course.seatsAvailable <= 0) return 'sold_out';
  if (course.seatsAvailable <= LOW_SEATS_THRESHOLD) return 'low';
  return 'available';
}

export function hasStarted(course: Pick<CourseDto, 'startDate'>, now: number): boolean {
  return Date.parse(course.startDate) <= now;
}

/** Mirrors the server's guard: published, not started yet, and a seat left. */
export function isBookable(course: CourseDto, now: number): boolean {
  return (
    course.status === COURSE_STATUS.PUBLISHED &&
    !hasStarted(course, now) &&
    course.seatsAvailable > 0
  );
}

export type BookingCta =
  | { kind: 'already_booked'; bookingId: string }
  | { kind: 'resume_payment'; bookingId: string }
  | { kind: 'closed' }
  | { kind: 'sold_out' }
  | { kind: 'login' }
  | { kind: 'book' };

interface BookingCtaInput {
  course: CourseDto;
  isSignedIn: boolean;
  /** The user's confirmed booking, or pending one with an active hold, for this course. */
  activeBooking: BookingDto | undefined;
  now: number;
}

/**
 * What the "Book seat" button does. The user's own booking wins over seat availability: a user
 * holding the last seat sees "Resume payment", not "Sold out".
 */
export function getBookingCta({
  course,
  isSignedIn,
  activeBooking,
  now,
}: BookingCtaInput): BookingCta {
  if (activeBooking?.status === BOOKING_STATUS.CONFIRMED) {
    return { kind: 'already_booked', bookingId: activeBooking.id };
  }
  if (activeBooking?.status === BOOKING_STATUS.PENDING) {
    return { kind: 'resume_payment', bookingId: activeBooking.id };
  }
  if (course.status !== COURSE_STATUS.PUBLISHED || hasStarted(course, now))
    return { kind: 'closed' };
  if (seatLevel(course) === 'sold_out') return { kind: 'sold_out' };
  if (!isSignedIn) return { kind: 'login' };
  return { kind: 'book' };
}
