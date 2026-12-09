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
    description: 'Your seat is held until the timer runs out. Pay to confirm it.',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'success',
    icon: CheckCircle2,
    description: 'Paid and confirmed. Your seat is reserved.',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'neutral',
    icon: Ban,
    description: 'This booking was cancelled and the seat released.',
  },
  failed: {
    label: 'Failed',
    tone: 'danger',
    icon: XCircle,
    description: 'Payment could not be completed, so the seat was released.',
  },
  expired: {
    label: 'Expired',
    tone: 'neutral',
    icon: TimerOff,
    description: 'The seat hold ran out before payment, so the seat was released.',
  },
};
