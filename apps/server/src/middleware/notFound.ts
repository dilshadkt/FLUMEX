import { ERROR_CODE } from '@app/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

export const notFound: RequestHandler = (req) => {
  throw new AppError(ERROR_CODE.NOT_FOUND, `Route ${req.method} ${req.path} not found`);
};
