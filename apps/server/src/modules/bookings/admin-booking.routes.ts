import { adminBookingsQuerySchema } from '@app/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate';
import type { BookingController } from './booking.controller';

/** Mounted under `/admin`, behind `authenticate` and `authorize('admin')`. */
export function createAdminBookingRouter(controller: BookingController): Router {
  const router = Router();
  router.get('/', validate({ query: adminBookingsQuerySchema }), controller.listForAdmin);
  return router;
}
