import {
  ERROR_HTTP_STATUS,
  type ApiErrorDetail,
  type ApiErrorMeta,
  type ErrorCode,
} from '@app/shared';

interface AppErrorOptions {
  details?: ApiErrorDetail[];
  meta?: ApiErrorMeta;
  cause?: unknown;
}

/** An expected failure with an API error code. The error handler turns it into the envelope. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details: ApiErrorDetail[] | undefined;
  readonly meta: ApiErrorMeta | undefined;

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.details = options.details;
    this.meta = options.meta;
  }

  get status(): number {
    return ERROR_HTTP_STATUS[this.code];
  }
}
