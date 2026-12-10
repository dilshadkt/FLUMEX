import { adminPaymentsQuerySchema } from '@app/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate';
import type { PaymentController } from './payment.controller';

/** Mounted under `/admin`, behind `authenticate` and `authorize('admin')`. */
export function createAdminPaymentRouter(controller: PaymentController): Router {
  const router = Router();
  router.get('/', validate({ query: adminPaymentsQuerySchema }), controller.listForAdmin);
  return router;
}
