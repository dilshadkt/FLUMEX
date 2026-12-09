import { zodResolver } from '@hookform/resolvers/zod';
import { ERROR_CODE, FIELD_LIMITS, type CreateCourseInput } from '@app/shared';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { COURSE_TYPE_OPTIONS } from '@/features/courses/components/CourseFilters';
import { isApiClientError } from '@/lib/apiError';
import { applyServerFieldErrors } from '@/lib/forms';
import {
  COURSE_FORM_FIELDS,
  courseFormSchema,
  EMPTY_COURSE_FORM,
  toCoursePayload,
  type CourseFormValues,
} from '../courseForm';

interface CourseFormProps {
  defaultValues?: CourseFormValues;
  submitLabel: string;
  onSubmit: (payload: CreateCourseInput) => Promise<unknown>;
  /** Shown under the capacity field, e.g. how many seats are already booked. */
  capacityHint?: string;
  /** Editing: keep Save disabled until something changed. */
  requireChanges?: boolean;
}

/** One form for both creating and editing a course. */
export function CourseForm({
  defaultValues = EMPTY_COURSE_FORM,
  submitLabel,
  onSubmit,
  capacityHint,
  requireChanges = false,
}: CourseFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(courseFormSchema),
    defaultValues,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toCoursePayload(values));
    } catch (error) {
      if (applyServerFieldErrors<CourseFormValues>(error, setError, COURSE_FORM_FIELDS)) return;
      // A capacity below the booked seats comes back as a CONFLICT for that field.
      if (isApiClientError(error, ERROR_CODE.CONFLICT) && error.meta.bookedSeats !== undefined) {
        setError('capacity', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      setError('root.server', {
        type: 'server',
        message: isApiClientError(error) ? error.message : 'Could not save the course.',
      });
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-6">
      {errors.root?.server ? (
        <Alert tone="danger" title="Could not save the course">
          {errors.root.server.message}
        </Alert>
      ) : null}

      <Card className="space-y-5 p-5">
        <h2 className="text-base font-semibold text-slate-900">Basics</h2>
        <FormField label="Title" error={errors.title?.message} required>
          <Input maxLength={FIELD_LIMITS.COURSE_TITLE_MAX} {...register('title')} />
        </FormField>
        <FormField label="Description" error={errors.description?.message} required>
          <Textarea
            rows={6}
            maxLength={FIELD_LIMITS.COURSE_DESCRIPTION_MAX}
            {...register('description')}
          />
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Type" error={errors.type?.message} required>
            <Select options={COURSE_TYPE_OPTIONS} {...register('type')} />
          </FormField>
          <FormField label="Instructor" error={errors.instructor?.message} required>
            <Input {...register('instructor')} />
          </FormField>
        </div>
      </Card>

      <Card className="space-y-5 p-5">
        <h2 className="text-base font-semibold text-slate-900">Schedule and place</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Starts"
            error={errors.startDate?.message}
            hint="Your local time"
            required
          >
            <Input type="datetime-local" {...register('startDate')} />
          </FormField>
          <FormField label="Ends" error={errors.endDate?.message} hint="Optional">
            <Input type="datetime-local" {...register('endDate')} />
          </FormField>
        </div>
        <FormField
          label="Location or mode"
          error={errors.location?.message}
          hint='For example "Online (Zoom)" or "Bengaluru, Koramangala"'
          required
        >
          <Input {...register('location')} />
        </FormField>
      </Card>

      <Card className="space-y-5 p-5">
        <h2 className="text-base font-semibold text-slate-900">Price and seats</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Price (₹)"
            error={errors.price?.message}
            hint="In rupees. 0 makes it free."
            required
          >
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              {...register('price', { valueAsNumber: true })}
            />
          </FormField>
          <FormField label="Capacity" error={errors.capacity?.message} hint={capacityHint} required>
            <Input
              type="number"
              inputMode="numeric"
              min={FIELD_LIMITS.CAPACITY_MIN}
              max={FIELD_LIMITS.CAPACITY_MAX}
              step={1}
              {...register('capacity', { valueAsNumber: true })}
            />
          </FormField>
        </div>
        <FormField
          label="Thumbnail URL"
          error={errors.thumbnailUrl?.message}
          hint="Optional, https://…"
        >
          <Input type="url" inputMode="url" placeholder="https://" {...register('thumbnailUrl')} />
        </FormField>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <ButtonLink to="/admin/courses" variant="secondary">
          Cancel
        </ButtonLink>
        <Button type="submit" isLoading={isSubmitting} disabled={requireChanges && !isDirty}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
