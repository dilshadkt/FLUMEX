import { z } from 'zod';
import { ADMIN_SETTABLE_COURSE_STATUSES, COURSE_STATUSES } from '../constants/courseStatus';
import { COURSE_TYPES } from '../constants/courseType';
import { FIELD_LIMITS } from '../constants/limits';
import { isoDateTimeSchema, paginationQuerySchema } from './common.schema';

const END_BEFORE_START_MESSAGE = 'End date must be after the start date';

/**
 * Editable course fields as the API receives them. `price` is in paise; the client form
 * extends this object to take rupees and converts before sending.
 */
export const courseFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(FIELD_LIMITS.COURSE_TITLE_MIN, {
      error: `Title must be at least ${FIELD_LIMITS.COURSE_TITLE_MIN} characters`,
    })
    .max(FIELD_LIMITS.COURSE_TITLE_MAX, {
      error: `Title must be at most ${FIELD_LIMITS.COURSE_TITLE_MAX} characters`,
    }),
  description: z
    .string()
    .trim()
    .min(FIELD_LIMITS.COURSE_DESCRIPTION_MIN, {
      error: `Description must be at least ${FIELD_LIMITS.COURSE_DESCRIPTION_MIN} characters`,
    })
    .max(FIELD_LIMITS.COURSE_DESCRIPTION_MAX, {
      error: `Description must be at most ${FIELD_LIMITS.COURSE_DESCRIPTION_MAX} characters`,
    }),
  type: z.enum(COURSE_TYPES, { error: 'Choose course or workshop' }),
  price: z
    .number({ error: 'Enter a price' })
    .int({ error: 'Price must be a whole number of paise' })
    .min(0, { error: 'Price cannot be negative' })
    .max(FIELD_LIMITS.PRICE_MAX_PAISE, { error: 'Price is too high' }),
  startDate: isoDateTimeSchema,
  endDate: isoDateTimeSchema.nullable().optional(),
  capacity: z
    .number({ error: 'Enter a capacity' })
    .int({ error: 'Capacity must be a whole number' })
    .min(FIELD_LIMITS.CAPACITY_MIN, {
      error: `Capacity must be at least ${FIELD_LIMITS.CAPACITY_MIN}`,
    })
    .max(FIELD_LIMITS.CAPACITY_MAX, {
      error: `Capacity must be at most ${FIELD_LIMITS.CAPACITY_MAX}`,
    }),
  location: z
    .string()
    .trim()
    .min(1, { error: 'Enter a location or mode' })
    .max(FIELD_LIMITS.COURSE_LOCATION_MAX, { error: 'Location is too long' }),
  instructor: z
    .string()
    .trim()
    .min(FIELD_LIMITS.NAME_MIN, { error: 'Enter the instructor name' })
    .max(FIELD_LIMITS.INSTRUCTOR_MAX, { error: 'Instructor name is too long' }),
  thumbnailUrl: z
    .url({ protocol: /^https?$/, error: 'Enter a valid http(s) URL' })
    .max(FIELD_LIMITS.URL_MAX, { error: 'URL is too long' })
    .nullable()
    .optional(),
});

function endsAfterStart(value: { startDate?: string; endDate?: string | null }): boolean {
  if (!value.startDate || !value.endDate) return true;
  return Date.parse(value.endDate) > Date.parse(value.startDate);
}

export const createCourseSchema = courseFieldsSchema
  .extend({
    status: z.enum(COURSE_STATUSES).optional(),
  })
  .refine(endsAfterStart, { error: END_BEFORE_START_MESSAGE, path: ['endDate'] });

/**
 * Partial edit. When only one of startDate/endDate is sent, the server checks the pair
 * against the stored value. `null` clears `endDate` or `thumbnailUrl`.
 */
export const updateCourseSchema = courseFieldsSchema
  .partial()
  .refine(endsAfterStart, { error: END_BEFORE_START_MESSAGE, path: ['endDate'] })
  .refine((value) => Object.values(value).some((field: unknown) => field !== undefined), {
    error: 'Change at least one field',
  });

export const updateCourseStatusSchema = z.object({
  status: z.enum(ADMIN_SETTABLE_COURSE_STATUSES, {
    error: 'Status must be published or unpublished',
  }),
});

export const courseListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(FIELD_LIMITS.SEARCH_MAX).optional(),
  type: z.enum(COURSE_TYPES).optional(),
  upcoming: z.stringbool().optional(),
});

export const adminCourseListQuerySchema = courseListQuerySchema.extend({
  status: z.enum(COURSE_STATUSES).optional(),
});

export type CourseFieldsInput = z.infer<typeof courseFieldsSchema>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type UpdateCourseStatusInput = z.infer<typeof updateCourseStatusSchema>;
export type CourseListQuery = z.infer<typeof courseListQuerySchema>;
export type AdminCourseListQuery = z.infer<typeof adminCourseListQuerySchema>;
