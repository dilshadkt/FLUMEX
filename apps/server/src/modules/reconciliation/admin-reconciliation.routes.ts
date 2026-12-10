import { Router } from 'express';
import type { ReconciliationController } from './reconciliation.controller';

/** Mounted under `/admin/reconcile`, behind `authenticate` and `authorize('admin')`. */
export function createAdminReconciliationRouter(controller: ReconciliationController): Router {
  const router = Router();
  router.post('/', controller.run);
  return router;
}
