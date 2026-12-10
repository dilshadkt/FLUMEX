import { ERROR_CODE } from '@app/shared';
import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { AppError } from '../utils/AppError';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

export const AUTH_RATE_LIMITS = {
  login: { windowMs: FIFTEEN_MINUTES_MS, limit: 10 },
  register: { windowMs: ONE_HOUR_MS, limit: 10 },
} as const;

function limiter(windowMs: number, limit: number, message: string): RateLimitRequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(ERROR_CODE.RATE_LIMITED, message));
    },
  });
}

/** Per-IP limits on the endpoints that take a password (brute force, account spam). */
export function createAuthRateLimiters() {
  return {
    login: limiter(
      AUTH_RATE_LIMITS.login.windowMs,
      AUTH_RATE_LIMITS.login.limit,
      'Too many login attempts. Please wait a few minutes and try again.',
    ),
    register: limiter(
      AUTH_RATE_LIMITS.register.windowMs,
      AUTH_RATE_LIMITS.register.limit,
      'Too many accounts created from this network. Please try again later.',
    ),
  };
}

export type AuthRateLimiters = ReturnType<typeof createAuthRateLimiters>;
