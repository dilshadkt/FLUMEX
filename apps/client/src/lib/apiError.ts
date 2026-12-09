import {
  ERROR_CODE,
  isApiError,
  type ApiErrorDetail,
  type ApiErrorMeta,
  type ErrorCode,
} from '@app/shared';
import axios from 'axios';

const NETWORK_ERROR_MESSAGE = "Can't reach the server. Check your connection and try again.";
const UNKNOWN_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/** Every failed request reaches the UI as this one typed error. */
export class ApiClientError extends Error {
  readonly code: ErrorCode;
  /** HTTP status; `0` when no response arrived (offline, timeout, CORS). */
  readonly status: number;
  readonly details: ApiErrorDetail[];
  readonly meta: ApiErrorMeta;

  constructor(params: {
    code: ErrorCode;
    message: string;
    status: number;
    details?: ApiErrorDetail[];
    meta?: ApiErrorMeta;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.code = params.code;
    this.status = params.status;
    this.details = params.details ?? [];
    this.meta = params.meta ?? {};
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }

  /** No response or a 5xx: the outcome on the server is unknown. */
  get isInconclusive(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

export function toApiClientError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) return error;

  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data;
    if (isApiError(body)) {
      return new ApiClientError({ ...body.error, status: error.response?.status ?? 0 });
    }
    if (!error.response) {
      return new ApiClientError({
        code: ERROR_CODE.INTERNAL_ERROR,
        message: NETWORK_ERROR_MESSAGE,
        status: 0,
      });
    }
    return new ApiClientError({
      code: ERROR_CODE.INTERNAL_ERROR,
      message: UNKNOWN_ERROR_MESSAGE,
      status: error.response.status,
    });
  }

  return new ApiClientError({
    code: ERROR_CODE.INTERNAL_ERROR,
    message: error instanceof Error ? error.message : UNKNOWN_ERROR_MESSAGE,
    status: 0,
  });
}

export function isApiClientError(error: unknown, code?: ErrorCode): error is ApiClientError {
  return error instanceof ApiClientError && (code === undefined || error.code === code);
}

export function errorMessage(error: unknown): string {
  return toApiClientError(error).message;
}
