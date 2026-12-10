import {
  createOrderSchema,
  myPaymentsQuerySchema,
  paymentFailureSchema,
  verifyPaymentSchema,
} from '@app/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate';
import type { PaymentController } from './payment.controller';

/** Mounted behind `authenticate`. */
export function createPaymentRouter(controller: PaymentController): Router {
  const router = Router();
  router.post('/orders', validate({ body: createOrderSchema }), controller.createOrder);
  router.post('/verify', validate({ body: verifyPaymentSchema }), controller.verify);
  router.post('/failure', validate({ body: paymentFailureSchema }), controller.recordFailure);
  router.get('/me', validate({ query: myPaymentsQuerySchema }), controller.listMine);
  return router;
}
