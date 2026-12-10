import type { Server } from 'node:http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { InvalidConfigError, loadConfig } from './config/env';
import { createLogger, type Logger } from './config/logger';
import { startBookingExpiryJob } from './modules/bookings/bookingExpiry.job';
import { createRazorpayGateway } from './modules/payments/gateway/razorpay.gateway';
import { startReconciliationJob } from './modules/reconciliation/reconciliation.job';
import { systemClock } from './utils/clock';
import type { IntervalJob } from './utils/intervalJob';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function registerShutdown(server: Server, jobs: IntervalJob[], logger: Logger): void {
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down');
    // Exit even if a connection refuses to close.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    try {
      await closeServer(server);
      await Promise.all(jobs.map((job) => job.stop()));
      await disconnectDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, 'Shutdown failed');
      process.exit(1);
    }
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'Unhandled promise rejection');
  });

  const { app, services } = createApp({
    config,
    logger,
    clock: systemClock,
    gateway: createRazorpayGateway(config.razorpay),
  });
  await connectDatabase(config.mongoUri, logger);

  const jobs = [
    startBookingExpiryJob({
      bookingService: services.bookingService,
      intervalMs: config.jobs.expirySweepIntervalMs,
      logger,
    }),
    startReconciliationJob({
      reconciliationService: services.reconciliationService,
      intervalMs: config.jobs.reconcileIntervalMs,
      logger,
    }),
  ];

  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'API listening');
  });
  registerShutdown(server, jobs, logger);
}

main().catch((error: unknown) => {
  // The logger may not exist yet (bad config), so this is the one place stderr is used directly.
  const message = error instanceof InvalidConfigError ? error.message : error;
  process.stderr.write(
    `Failed to start the server: ${String(message instanceof Error ? message.stack : message)}\n`,
  );
  process.exit(1);
});
