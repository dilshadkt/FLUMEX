import {
  courseFieldsSchema,
  FIELD_LIMITS,
  PAISE_PER_RUPEE,
  type CourseDto,
  type CreateCourseInput,
} from '@app/shared';
import { z } from 'zod';
import { dateTimeLocalToIso, isoToDateTimeLocal } from '@/lib/dates';
import { hasWholePaise, paiseToRupees, rupeesToPaise } from '@/lib/money';

const fields = courseFieldsSchema.shape;
const MAX_PRICE_RUPEES = FIELD_LIMITS.PRICE_MAX_PAISE / PAISE_PER_RUPEE;

const dateTimeLocal = (requiredMessage: string) =>
  z
    .string()
    .min(1, { error: requiredMessage })
    .refine((value) => dateTimeLocalToIso(value) !== null, {
      error: 'Enter a valid date and time',
    });

/**
 * The admin form's shape. It reuses the shared field rules and differs from the API only where
 * the UI does: price in rupees, local date-times, and empty strings for optional fields.
 */
export const courseFormSchema = z
  .object({
    title: fields.title,
    description: fields.description,
    type: fields.type,
    price: z
      .number({ error: 'Enter a price' })
      .min(0, { error: 'Price cannot be negative' })
      .max(MAX_PRICE_RUPEES, { error: 'Price is too high' })
      .refine(hasWholePaise, { error: 'Use at most two decimal places' }),
    startDate: dateTimeLocal('Choose a start date and time'),
    endDate: z.string(),
    capacity: fields.capacity,
    location: fields.location,
    instructor: fields.instructor,
    thumbnailUrl: z
      .string()
      .trim()
      .refine((value) => value === '' || fields.thumbnailUrl.safeParse(value).success, {
        error: 'Enter a valid http(s) URL',
      }),
  })
  .refine(
    (values) => {
      const start = dateTimeLocalToIso(values.startDate);
      const end = dateTimeLocalToIso(values.endDate);
      return !start || !end || Date.parse(end) > Date.parse(start);
    },
    { error: 'End date must be after the start date', path: ['endDate'] },
  );

export type CourseFormValues = z.infer<typeof courseFormSchema>;

export const COURSE_FORM_FIELDS = [
  'title',
  'description',
  'type',
  'price',
  'startDate',
  'endDate',
  'capacity',
  'location',
  'instructor',
  'thumbnailUrl',
] as const satisfies readonly (keyof CourseFormValues)[];

export const EMPTY_COURSE_FORM: CourseFormValues = {
  title: '',
  description: '',
  type: 'course',
  price: Number.NaN,
  startDate: '',
  endDate: '',
  capacity: Number.NaN,
  location: '',
  instructor: '',
  thumbnailUrl: '',
};

export function toCourseFormValues(course: CourseDto): CourseFormValues {
  return {
    title: course.title,
    description: course.description,
    type: course.type,
    price: paiseToRupees(course.price),
    startDate: isoToDateTimeLocal(course.startDate),
    endDate: isoToDateTimeLocal(course.endDate),
    capacity: course.capacity,
    location: course.location,
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl ?? '',
  };
}

/** Form values → API body: rupees to paise, local time to UTC ISO, empty to null. */
export function toCoursePayload(values: CourseFormValues): CreateCourseInput {
  return {
    title: values.title,
    description: values.description,
    type: values.type,
    price: rupeesToPaise(values.price),
    startDate: dateTimeLocalToIso(values.startDate) ?? '',
    endDate: dateTimeLocalToIso(values.endDate),
    capacity: values.capacity,
    location: values.location,
    instructor: values.instructor,
    thumbnailUrl: values.thumbnailUrl || null,
  };
}
