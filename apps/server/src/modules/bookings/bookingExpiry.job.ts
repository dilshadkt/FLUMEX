import type { Logger } from '../../config/logger';
import { startIntervalJob, type IntervalJob } from '../../utils/intervalJob';
import type { BookingService } from './booking.service';

export function startBookingExpiryJob(deps: {
  bookingService: BookingService;
  intervalMs: number;
  logger: Logger;
}): IntervalJob {
  return startIntervalJob({
    name: 'booking-expiry',
    intervalMs: deps.intervalMs,
    logger: deps.logger,
    run: () => deps.bookingService.expireOverdueBookings(),
  });
}
