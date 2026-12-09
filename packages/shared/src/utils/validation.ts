import type { z } from 'zod';
import type { ApiErrorDetail } from '../types/api';

/** Turns Zod issues into the `details` of a VALIDATION_ERROR, with dot-joined paths. */
export function toValidationDetails(error: z.ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}
