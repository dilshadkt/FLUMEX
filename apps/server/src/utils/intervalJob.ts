import type { Logger } from '../config/logger';

interface IntervalJobOptions {
  name: string;
  intervalMs: number;
  logger: Logger;
  run: () => Promise<unknown>;
}

export interface IntervalJob {
  stop: () => Promise<void>;
}

/**
 * Runs `run` every `intervalMs`, never overlapping itself in this process. Runs in other
 * processes are harmless because every write the jobs make is a conditional transition.
 */
export function startIntervalJob({
  name,
  intervalMs,
  logger,
  run,
}: IntervalJobOptions): IntervalJob {
  let current: Promise<void> | null = null;

  const tick = () => {
    if (current) return;
    current = run()
      .then((result) => {
        logger.debug({ job: name, result }, 'Job run finished');
      })
      .catch((error: unknown) => {
        logger.error({ job: name, err: error }, 'Job run failed');
      })
      .finally(() => {
        current = null;
      });
  };

  const timer = setInterval(tick, intervalMs);
  // A pending tick must not keep the process alive on shutdown.
  timer.unref();
  logger.info({ job: name, intervalMs }, 'Job started');

  return {
    stop: async () => {
      clearInterval(timer);
      await current;
    },
  };
}
