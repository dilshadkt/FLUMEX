import { z } from 'zod';
import { FIELD_LIMITS, PAGINATION } from '../constants/limits';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const SLUG_OR_ID_PATTERN = /^[a-z\d-]+$/i;

export const objectIdSchema = z.string().trim().regex(OBJECT_ID_PATTERN, { error: 'Invalid id' });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(FIELD_LIMITS.EMAIL_MAX, { error: 'Email is too long' })
  .pipe(z.email({ error: 'Enter a valid email address' }));

/** ISO 8601 date-time with an explicit offset (`Z` or `+05:30`), as sent over the API. */
export const isoDateTimeSchema = z.iso.datetime({
  offset: true,
  error: 'Enter a valid date and time',
});

/** Calendar date `YYYY-MM-DD`, used by date-range filters. */
export const isoDateSchema = z.iso.date({ error: 'Enter a valid date (YYYY-MM-DD)' });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(PAGINATION.DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
});

export const idParamsSchema = z.object({
  id: objectIdSchema,
});

export const idOrSlugParamsSchema = z.object({
  idOrSlug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(SLUG_OR_ID_PATTERN, { error: 'Invalid id or slug' }),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type IdParams = z.infer<typeof idParamsSchema>;
export type IdOrSlugParams = z.infer<typeof idOrSlugParamsSchema>;
