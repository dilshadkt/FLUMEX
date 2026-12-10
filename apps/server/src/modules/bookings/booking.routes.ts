import { createBookingSchema, idParamsSchema, myBookingsQuerySchema, ROLE } from '@app/shared';
import { Router } from 'express';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import type { BookingController } from './booking.controller';

/** Mounted behind `authenticate`. Ownership is checked in the service. */
export function createBookingRouter(controller: BookingController): Router {
  const router = Router();
  // Admins manage courses; only learners book them.
  router.post(
    '/',
    authorize(ROLE.USER),
    validate({ body: createBookingSchema }),
    controller.create,
  );
  // Before `/:id`, so "me" is not read as an id.
  router.get('/me', validate({ query: myBookingsQuerySchema }), controller.listMine);
  router.get('/:id', validate({ params: idParamsSchema }), controller.get);
  router.post('/:id/cancel', validate({ params: idParamsSchema }), controller.cancel);
  return router;
}
