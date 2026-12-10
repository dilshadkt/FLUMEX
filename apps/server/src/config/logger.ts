import { pino, type Logger } from 'pino';
import type { AppConfig } from './env';

export type { Logger };

/** Never written to the logs: credentials, tokens and cookies. */
const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.accessToken',
  '*.refreshToken',
];

export function createLogger(config: Pick<AppConfig, 'logLevel' | 'isProduction'>): Logger {
  return pino({
    level: config.logLevel,
    redact: { paths: REDACTED_PATHS, censor: '[redacted]' },
    // Readable logs in development; one JSON object per line in production.
    ...(config.isProduction
      ? {}
      : { transport: { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss' } } }),
  });
}
