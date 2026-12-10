import {
  BOOKING_STATUS,
  COURSE_STATUS,
  isRecordedType,
  type BookingDto,
  type CourseDto,
} from '@app/shared';

/** At or below this many seats, cards show "Only N left". */
export const LOW_SEATS_THRESHOLD = 5;

/** `unlimited`: a recorded course, which any number of learners can buy. */
export type SeatLevel = 'unlimited' | 'sold_out' | 'low' | 'available';

export function seatLevel(course: Pick<CourseDto, 'seatsAvailable'>): SeatLevel {
  if (course.seatsAvailable === null) return 'unlimited';
  if (course.seatsAvailable <= 0) return 'sold_out';
  if (course.seatsAvailable <= LOW_SEATS_THRESHOLD) return 'low';
  return 'available';
}

/** Only a live session starts; a recorded course (no date) never does. */
export function hasStarted(course: Pick<CourseDto, 'startDate'>, now: number): boolean {
  return course.startDate !== null && Date.parse(course.startDate) <= now;
}

/** Mirrors the server's guard: published, not started yet, and a seat left (if seats apply). */
export function isBookable(course: CourseDto, now: number): boolean {
  return (
    course.status === COURSE_STATUS.PUBLISHED &&
    !hasStarted(course, now) &&
    seatLevel(course) !== 'sold_out'
  );
}

export type BookingCta =
  | { kind: 'watch'; bookingId: string }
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
 * holding the last seat sees "Resume payment", not "Sold out". A bought recorded course
 * offers "Watch now".
 */
export function getBookingCta({
  course,
  isSignedIn,
  activeBooking,
  now,
}: BookingCtaInput): BookingCta {
  if (activeBooking?.status === BOOKING_STATUS.CONFIRMED) {
    return isRecordedType(course.type)
      ? { kind: 'watch', bookingId: activeBooking.id }
      : { kind: 'already_booked', bookingId: activeBooking.id };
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
