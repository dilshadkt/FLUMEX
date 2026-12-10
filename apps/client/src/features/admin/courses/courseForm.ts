import {
  courseFieldsSchema,
  courseTypeIssues,
  FIELD_LIMITS,
  isRecordedType,
  PAISE_PER_RUPEE,
  type AdminCourseDto,
  type CreateCourseInput,
} from '@app/shared';
import { z } from 'zod';
import { dateTimeLocalToIso, isoToDateTimeLocal } from '@/lib/dates';
import { hasWholePaise, paiseToRupees, rupeesToPaise } from '@/lib/money';

const fields = courseFieldsSchema.shape;
const MAX_PRICE_RUPEES = FIELD_LIMITS.PRICE_MAX_PAISE / PAISE_PER_RUPEE;

/** The first message a shared field rule gives for this value, if any. */
function firstError(schema: z.ZodType, value: unknown): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid value');
}

/**
 * The admin form's shape. It reuses the shared field rules and differs from the API only where
 * the UI does: price in rupees, local date-times, and empty strings (or NaN for a number) for
 * fields left blank. Which fields are required depends on the type: a recorded course needs its
 * video link, a live workshop its start, place and capacity. The fields of the other type stay
 * in the form (so switching back keeps what was typed) but are not checked or sent.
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
    videoUrl: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    capacity: z.number().or(z.nan()),
    location: z.string(),
    instructor: fields.instructor,
    thumbnailUrl: z
      .string()
      .trim()
      .refine((value) => value === '' || fields.thumbnailUrl.safeParse(value).success, {
        error: 'Enter a valid http(s) URL',
      }),
  })
  .superRefine(
    (values, context) => {
      const add = (path: keyof CourseFormValues, message: string | null) => {
        if (message) context.addIssue({ code: 'custom', path: [path], message });
      };
      // Runs even while other fields are invalid (see `when`), so read the values defensively.
      const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
      const videoUrl = text(values.videoUrl);
      const location = text(values.location);
      const startDate = text(values.startDate);
      const endDate = text(values.endDate);
      const capacity =
        typeof values.capacity === 'number' && !Number.isNaN(values.capacity)
          ? values.capacity
          : null;

      // Missing fields first, with the same messages the API uses.
      const issues = courseTypeIssues({
        type: values.type,
        videoUrl: videoUrl || null,
        startDate: startDate || null,
        location: location || null,
        capacity,
      });
      for (const issue of issues) add(issue.path, issue.message);
      const missing = new Set(issues.map((issue) => issue.path));

      if (isRecordedType(values.type)) {
        if (!missing.has('videoUrl')) add('videoUrl', firstError(fields.videoUrl, videoUrl));
        return;
      }

      const start = dateTimeLocalToIso(startDate);
      const end = dateTimeLocalToIso(endDate);
      if (!missing.has('startDate') && !start) add('startDate', 'Enter a valid date and time');
      if (endDate && !end) add('endDate', 'Enter a valid date and time');
      if (start && end && Date.parse(end) <= Date.parse(start)) {
        add('endDate', 'End date must be after the start date');
      }
      if (!missing.has('location')) add('location', firstError(fields.location, location));
      if (capacity !== null) add('capacity', firstError(fields.capacity, capacity));
    },
    // Show these next to the other errors on the first submit, not only once the rest is valid.
    { when: ({ value }) => typeof value === 'object' && value !== null },
  );

export type CourseFormValues = z.infer<typeof courseFormSchema>;

export const COURSE_FORM_FIELDS = [
  'title',
  'description',
  'type',
  'price',
  'videoUrl',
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
  videoUrl: '',
  startDate: '',
  endDate: '',
  capacity: Number.NaN,
  location: '',
  instructor: '',
  thumbnailUrl: '',
};

export function toCourseFormValues(course: AdminCourseDto): CourseFormValues {
  return {
    title: course.title,
    description: course.description,
    type: course.type,
    price: paiseToRupees(course.price),
    videoUrl: course.videoUrl ?? '',
    startDate: isoToDateTimeLocal(course.startDate),
    endDate: isoToDateTimeLocal(course.endDate),
    capacity: course.capacity ?? Number.NaN,
    location: course.location ?? '',
    instructor: course.instructor,
    thumbnailUrl: course.thumbnailUrl ?? '',
  };
}

/**
 * Form values → API body: rupees to paise, local time to UTC ISO, empty to null. Only the
 * fields of the chosen type are sent; the others go as null.
 */
export function toCoursePayload(values: CourseFormValues): CreateCourseInput {
  const common = {
    title: values.title,
    description: values.description,
    type: values.type,
    price: rupeesToPaise(values.price),
    instructor: values.instructor,
    thumbnailUrl: values.thumbnailUrl || null,
  };
  if (isRecordedType(values.type)) {
    return {
      ...common,
      videoUrl: values.videoUrl.trim(),
      startDate: null,
      endDate: null,
      capacity: null,
      location: null,
    };
  }
  return {
    ...common,
    videoUrl: null,
    startDate: dateTimeLocalToIso(values.startDate),
    endDate: dateTimeLocalToIso(values.endDate),
    capacity: Number.isNaN(values.capacity) ? null : values.capacity,
    location: values.location.trim(),
  };
}
