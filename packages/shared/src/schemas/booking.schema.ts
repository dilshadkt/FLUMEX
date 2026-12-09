import { z } from 'zod';
import { BOOKING_STATUSES } from '../constants/bookingStatus';
import { FIELD_LIMITS } from '../constants/limits';
import { isoDateSchema, objectIdSchema, paginationQuerySchema } from './common.schema';

export const createBookingSchema = z.object({
  courseId: objectIdSchema,
});

export const myBookingsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(BOOKING_STATUSES).optional(),
});

/** `from` and `to` are inclusive calendar dates on the booking's creation time (UTC). */
export const adminBookingsQuerySchema = myBookingsQuerySchema
  .extend({
    courseId: objectIdSchema.optional(),
    email: z.string().trim().toLowerCase().min(1).max(FIELD_LIMITS.EMAIL_MAX).optional(),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    error: '"From" must be on or before "to"',
    path: ['to'],
  });

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type MyBookingsQuery = z.infer<typeof myBookingsQuerySchema>;
export type AdminBookingsQuery = z.infer<typeof adminBookingsQuerySchema>;
