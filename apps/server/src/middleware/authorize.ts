import { ERROR_CODE, type Role } from '@app/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

/** Allows only callers with one of `roles`. Runs after `authenticate`. */
export function authorize(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
    if (!roles.includes(req.auth.role)) {
      throw new AppError(ERROR_CODE.FORBIDDEN, 'You do not have access to this resource');
    }
    next();
  };
}

/** The authenticated caller. Only for handlers mounted behind `authenticate`. */
export function requireAuth(req: Express.Request) {
  if (!req.auth) throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
  return req.auth;
}
