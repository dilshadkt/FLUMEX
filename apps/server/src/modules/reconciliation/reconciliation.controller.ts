import type { Request, Response } from 'express';
import { sendData } from '../../utils/response';
import type { ReconciliationService } from './reconciliation.service';

export function createReconciliationController(deps: {
  reconciliationService: ReconciliationService;
}) {
  return {
    run: async (_req: Request, res: Response) => {
      sendData(res, await deps.reconciliationService.run());
    },
  };
}

export type ReconciliationController = ReturnType<typeof createReconciliationController>;
