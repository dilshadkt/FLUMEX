import {
  BOOKING_STATUS,
  isSeatHoldingStatus,
  type BookingDto,
  type BookingStatus,
} from '@app/shared';
import { Ban, CheckCircle2, Clock, TimerOff, XCircle, type LucideIcon } from 'lucide-react';
import type { BadgeTone } from '@/components/ui/Badge';

/** Pending and still inside the seat hold. */
export function isHoldActive(
  booking: Pick<BookingDto, 'status' | 'expiresAt'>,
  now: number,
): boolean {
  return booking.status === BOOKING_STATUS.PENDING && Date.parse(booking.expiresAt) > now;
}

export function holdRemainingMs(booking: Pick<BookingDto, 'expiresAt'>, now: number): number {
  return Math.max(0, Date.parse(booking.expiresAt) - now);
}

/** A booking can be paid only while its seat is held. */
export function canPay(booking: Pick<BookingDto, 'status' | 'expiresAt'>, now: number): boolean {
  return isHoldActive(booking, now);
}

/** Only pending bookings can be cancelled by their owner; confirmed ones are final. */
export function canCancel(booking: Pick<BookingDto, 'status'>): boolean {
  return booking.status === BOOKING_STATUS.PENDING;
}

/**
 * The booking that currently counts for this user and course: confirmed, or pending with the
 * hold still running. A pending booking whose hold has passed is about to be expired by the
 * server and no longer blocks a new booking.
 */
export function findActiveBooking(
  bookings: readonly BookingDto[],
  now: number,
): BookingDto | undefined {
  return bookings.find(
    (booking) =>
      isSeatHoldingStatus(booking.status) &&
      (booking.status === BOOKING_STATUS.CONFIRMED || isHoldActive(booking, now)),
  );
}

/** `on_demand`: a recorded course, which has no date and can be watched any time. */
export type SessionState = 'on_demand' | 'upcoming' | 'live' | 'ended';

/** Where the booked session is in time. Without an end date, a started session counts as ended. */
export function sessionState(
  course: Pick<BookingDto['course'], 'startDate' | 'endDate'>,
  now: number,
): SessionState {
  if (course.startDate === null) return 'on_demand';
  if (Date.parse(course.startDate) > now) return 'upcoming';
  if (course.endDate && Date.parse(course.endDate) > now) return 'live';
  return 'ended';
}

const SCHEDULE_GROUP: Record<SessionState, number> = {
  live: 0,
  upcoming: 1,
  on_demand: 2,
  ended: 3,
};

/**
 * Running and upcoming sessions first (soonest at the top), then recorded courses (newest
 * booking first), then past sessions, latest first.
 */
export function sortBySchedule(bookings: readonly BookingDto[], now: number): BookingDto[] {
  const group = (booking: BookingDto) => SCHEDULE_GROUP[sessionState(booking.course, now)];
  const start = (booking: BookingDto) => Date.parse(booking.course.startDate ?? booking.createdAt);
  return [...bookings].sort((a, b) => {
    if (group(a) !== group(b)) return group(a) - group(b);
    const difference = start(a) - start(b);
    return group(a) >= SCHEDULE_GROUP.on_demand ? -difference : difference;
  });
}

interface BookingStatusMeta {
  label: string;
  tone: BadgeTone;
  icon: LucideIcon;
  description: string;
}

export const BOOKING_STATUS_META: Record<BookingStatus, BookingStatusMeta> = {
  pending: {
    label: 'Awaiting payment',
    tone: 'warning',
    icon: Clock,
    description: 'Your place is held until the timer runs out. Pay to confirm it.',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'success',
    icon: CheckCircle2,
    description: 'Paid and confirmed. You are enrolled.',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'neutral',
    icon: Ban,
    description: 'This booking was cancelled and its place released.',
  },
  failed: {
    label: 'Failed',
    tone: 'danger',
    icon: XCircle,
    description: 'Payment could not be completed, so the place was released.',
  },
  expired: {
    label: 'Expired',
    tone: 'neutral',
    icon: TimerOff,
    description: 'The hold ran out before payment, so the place was released.',
  },
};
