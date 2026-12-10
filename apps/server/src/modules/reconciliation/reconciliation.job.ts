import type { Logger } from '../../config/logger';
import { startIntervalJob, type IntervalJob } from '../../utils/intervalJob';
import type { ReconciliationService } from './reconciliation.service';

export function startReconciliationJob(deps: {
  reconciliationService: ReconciliationService;
  intervalMs: number;
  logger: Logger;
}): IntervalJob {
  return startIntervalJob({
    name: 'reconciliation',
    intervalMs: deps.intervalMs,
    logger: deps.logger,
    run: () => deps.reconciliationService.run(),
  });
}
