import type { ErrorCode } from '../constants/errorCodes';

/** ISO 8601 date-time string (UTC). All dates cross the API in this form. */
export type IsoDateString = string;

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

/** One field-level problem, e.g. from a VALIDATION_ERROR. `path` is dot-joined (`items.0.title`). */
export interface ApiErrorDetail {
  path: string;
  message: string;
}

/** Extra machine-readable context for some error codes. */
export interface ApiErrorMeta {
  /** ALREADY_BOOKED: the user's existing confirmed booking. */
  bookingId?: string;
  /** CONFLICT on a capacity edit: seats already taken. */
  bookedSeats?: number;
}

export interface ApiError {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: ApiErrorDetail[];
    meta?: ApiErrorMeta;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export type ApiPaginated<T> = ApiSuccess<Paginated<T>>;

/** Narrows an unknown response body (for example an Axios error's `response.data`). */
export function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) return false;
  if (!('success' in value) || value.success !== false) return false;
  if (!('error' in value) || typeof value.error !== 'object' || value.error === null) return false;
  return 'code' in value.error && typeof value.error.code === 'string';
}
