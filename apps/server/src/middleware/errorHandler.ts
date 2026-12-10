import { ERROR_CODE, ERROR_HTTP_STATUS, toValidationDetails, type ApiError } from '@app/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { Logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';

const INTERNAL_MESSAGE = 'Something went wrong. Please try again.';

/** body-parser errors carry a `type` such as `entity.parse.failed` or `entity.too.large`. */
function bodyParserErrorType(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('type' in error)) return null;
  return typeof error.type === 'string' && error.type.startsWith('entity.') ? error.type : null;
}

/** Maps any thrown error to an AppError. Unknown errors become INTERNAL_ERROR. */
function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    return new AppError(ERROR_CODE.VALIDATION_ERROR, 'Some fields are invalid', {
      details: toValidationDetails(error),
    });
  }
  const bodyErrorType = bodyParserErrorType(error);
  if (bodyErrorType) {
    const message =
      bodyErrorType === 'entity.too.large'
        ? 'Request body is too large'
        : 'Request body must be valid JSON';
    return new AppError(ERROR_CODE.VALIDATION_ERROR, message);
  }
  if (isDuplicateKeyError(error)) {
    return new AppError(ERROR_CODE.CONFLICT, 'This record already exists');
  }
  return new AppError(ERROR_CODE.INTERNAL_ERROR, INTERNAL_MESSAGE, { cause: error });
}

/** The one place errors become the API's error envelope. */
export function createErrorHandler(deps: {
  logger: Logger;
  isProduction: boolean;
}): ErrorRequestHandler {
  return (error: unknown, req, res, _next) => {
    const appError = toAppError(error);
    const status = ERROR_HTTP_STATUS[appError.code];
    const log = { requestId: req.id, method: req.method, path: req.path, code: appError.code };

    if (status >= 500) {
      deps.logger.error({ ...log, err: error }, 'Request failed');
    } else {
      deps.logger.info(log, appError.message);
    }

    const body: ApiError = {
      success: false,
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.details ? { details: appError.details } : {}),
        ...(appError.meta ? { meta: appError.meta } : {}),
      },
    };
    // Development only: the cause's message speeds up debugging. Never a stack in production.
    if (!deps.isProduction && status >= 500 && error instanceof Error) {
      res.status(status).json({ ...body, debug: { message: error.message } });
      return;
    }
    res.status(status).json(body);
  };
}
