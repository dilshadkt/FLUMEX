import { ERROR_CODE } from '@app/shared';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isApiClientError } from './apiError';

/**
 * Puts a server VALIDATION_ERROR's field messages onto the matching form fields.
 * Returns true when every detail found a field, so the caller can skip a form-level alert.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  if (!isApiClientError(error, ERROR_CODE.VALIDATION_ERROR) || error.details.length === 0) {
    return false;
  }
  let allMapped = true;
  for (const detail of error.details) {
    const field = fields.find((name) => name === detail.path);
    if (field) setError(field, { type: 'server', message: detail.message }, { shouldFocus: true });
    else allMapped = false;
  }
  return allMapped;
}
