import { zodResolver } from '@hookform/resolvers/zod';
import {
  COURSE_TYPES,
  ERROR_CODE,
  FIELD_LIMITS,
  isRecordedType,
  parseVideoUrl,
  type CourseType,
  type CreateCourseInput,
} from '@app/shared';
import { PlayCircle, Radio, type LucideIcon } from 'lucide-react';
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { VideoPlayer } from '@/features/courses/components/VideoPlayer';
import { isApiClientError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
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
  /** Editing a course people have bought: it cannot switch between recorded and live. */
  lockType?: boolean;
  /** Editing: keep Save disabled until something changed. */
  requireChanges?: boolean;
}

const TYPE_CHOICES: Record<CourseType, { title: string; description: string; icon: LucideIcon }> = {
  course: {
    title: 'Recorded course',
    description: 'A video learners watch on Flumex, any time, at their own pace.',
    icon: PlayCircle,
  },
  workshop: {
    title: 'Live workshop',
    description: 'A session on a set date, online or in person, with limited seats.',
    icon: Radio,
  },
};

const sectionTitle = 'text-base font-semibold text-slate-900';

/** One form for both creating and editing a course. The type decides which sections show. */
export function CourseForm({
  defaultValues = EMPTY_COURSE_FORM,
  submitLabel,
  onSubmit,
  capacityHint,
  lockType = false,
  requireChanges = false,
}: CourseFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(courseFormSchema),
    defaultValues,
  });
  const type = useWatch({ control, name: 'type' });
  const videoUrl = useWatch({ control, name: 'videoUrl' });
  const recorded = isRecordedType(type);
  const preview = parseVideoUrl(videoUrl) ? videoUrl.trim() : null;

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

      <Card className="space-y-4 p-5">
        <fieldset aria-describedby={errors.type ? 'course-type-error' : undefined}>
          <legend className={sectionTitle}>What are you creating?</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {COURSE_TYPES.map((value) => (
              <TypeChoice
                key={value}
                value={value}
                checked={type === value}
                disabled={lockType && type !== value}
                registration={register('type')}
              />
            ))}
          </div>
          {lockType ? (
            <p className="mt-3 text-xs text-slate-500">
              People have already bought this, so it stays a{' '}
              {recorded ? 'recorded course' : 'live workshop'}.
            </p>
          ) : null}
          {errors.type ? (
            <p id="course-type-error" className="mt-2 text-xs font-medium text-danger-700">
              {errors.type.message}
            </p>
          ) : null}
        </fieldset>
      </Card>

      <Card className="space-y-5 p-5">
        <h2 className={sectionTitle}>Basics</h2>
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
        <FormField label="Instructor" error={errors.instructor?.message} required>
          <Input {...register('instructor')} />
        </FormField>
      </Card>

      {recorded ? (
        <Card className="space-y-5 p-5">
          <div>
            <h2 className={sectionTitle}>Video</h2>
            <p className="mt-1 text-sm text-slate-500">
              Learners watch it here on Flumex once they have paid. It is never shown to anyone
              else.
            </p>
          </div>
          <FormField
            label="Video link"
            error={errors.videoUrl?.message}
            hint="A YouTube or Vimeo link (set the video to unlisted), or a direct .mp4 or .webm file"
            required
          >
            <Input
              type="url"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              {...register('videoUrl')}
            />
          </FormField>
          {preview ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Preview</p>
              <VideoPlayer url={preview} title="Video preview" className="rounded-xl" />
            </div>
          ) : null}
        </Card>
      ) : (
        <Card className="space-y-5 p-5">
          <h2 className={sectionTitle}>Schedule and place</h2>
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
      )}

      <Card className="space-y-5 p-5">
        <h2 className={sectionTitle}>{recorded ? 'Price' : 'Price and seats'}</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            label="Price (₹)"
            error={errors.price?.message}
            hint={
              recorded
                ? 'One payment for the course. 0 makes it free.'
                : 'In rupees. 0 makes it free.'
            }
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
          {recorded ? null : (
            <FormField
              label="Capacity"
              error={errors.capacity?.message}
              hint={capacityHint}
              required
            >
              <Input
                type="number"
                inputMode="numeric"
                min={FIELD_LIMITS.CAPACITY_MIN}
                max={FIELD_LIMITS.CAPACITY_MAX}
                step={1}
                {...register('capacity', { valueAsNumber: true })}
              />
            </FormField>
          )}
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

interface TypeChoiceProps {
  value: CourseType;
  checked: boolean;
  disabled: boolean;
  registration: UseFormRegisterReturn<'type'>;
}

/** A radio styled as a card: the whole card is the label, so all of it is clickable. */
function TypeChoice({ value, checked, disabled, registration }: TypeChoiceProps) {
  const { title, description, icon: Icon } = TYPE_CHOICES[value];
  return (
    <label
      className={cn(
        'relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink',
        checked
          ? 'border-ink bg-sky-wash ring-1 ring-ink'
          : 'border-slate-200 bg-white hover:border-slate-300',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <input type="radio" value={value} disabled={disabled} className="sr-only" {...registration} />
      <span
        aria-hidden="true"
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full',
          checked ? 'bg-ink text-white' : 'bg-sky-soft text-ink',
        )}
      >
        <Icon className="size-5" />
      </span>
      <span>
        <span className="block font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-600">{description}</span>
      </span>
    </label>
  );
}
