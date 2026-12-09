export const BOOKING_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
  EXPIRED: 'expired',
} as const;

export type BookingStatus = (typeof BOOKING_STATUS)[keyof typeof BOOKING_STATUS];

export const BOOKING_STATUSES = [
  BOOKING_STATUS.PENDING,
  BOOKING_STATUS.CONFIRMED,
  BOOKING_STATUS.CANCELLED,
  BOOKING_STATUS.FAILED,
  BOOKING_STATUS.EXPIRED,
] as const;

/** A booking in one of these statuses holds a seat (and counts as the user's active booking). */
export const SEAT_HOLDING_STATUSES = [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] as const;

/** Moving into one of these statuses from a seat-holding one gives the seat back. */
export const SEAT_RELEASING_STATUSES = [
  BOOKING_STATUS.CANCELLED,
  BOOKING_STATUS.FAILED,
  BOOKING_STATUS.EXPIRED,
] as const;

export type SeatHoldingStatus = (typeof SEAT_HOLDING_STATUSES)[number];

export function isSeatHoldingStatus(status: BookingStatus): status is SeatHoldingStatus {
  return (SEAT_HOLDING_STATUSES as readonly BookingStatus[]).includes(status);
}

/** Who or what caused a booking status change, recorded in `statusHistory`. */
export const BOOKING_TRANSITION_SOURCE = {
  USER: 'user',
  ADMIN: 'admin',
  CHECKOUT: 'checkout',
  WEBHOOK: 'webhook',
  RECONCILIATION: 'reconciliation',
  EXPIRY_JOB: 'expiry_job',
} as const;

export type BookingTransitionSource =
  (typeof BOOKING_TRANSITION_SOURCE)[keyof typeof BOOKING_TRANSITION_SOURCE];
