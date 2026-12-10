import type { AdminCourseDto } from '@app/shared';
import { useNavigate, useParams } from 'react-router';
import { NotFoundPage } from '@/app/NotFoundPage';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { pluralize } from '@/lib/format';
import { CourseForm } from '../components/CourseForm';
import { CourseStatusBadge } from '../components/CourseStatusBadge';
import { toCourseFormValues } from '../courseForm';
import { useAdminCourse, useUpdateCourse } from '../hooks';
import { BackToCourses } from './AdminCourseCreatePage';

export function AdminCourseEditPage() {
  const { id = '' } = useParams();
  const course = useAdminCourse(id);

  return (
    <div className="max-w-3xl">
      <QueryBoundary
        query={course}
        loading={<Skeleton className="h-[32rem] w-full rounded-card" />}
        errorTitle="Could not load this course"
        notFound={<NotFoundPage title="Course not found" description="It may have been deleted." />}
      >
        {(data) => <EditCourse course={data} />}
      </QueryBoundary>
    </div>
  );
}

function EditCourse({ course }: { course: AdminCourseDto }) {
  const updateCourse = useUpdateCourse(course.id);
  const navigate = useNavigate();
  const toast = useToast();
  // Only a live workshop has seats; a recorded course just counts its learners.
  const bookedSeats =
    course.capacity === null ? null : course.capacity - (course.seatsAvailable ?? course.capacity);

  return (
    <>
      <PageHeader
        title={`Edit: ${course.title}`}
        description={<CourseStatusBadge status={course.status} />}
        eyebrow={<BackToCourses />}
      />
      <CourseForm
        // Remount with fresh values if the course changes underneath (e.g. after saving).
        key={course.updatedAt}
        defaultValues={toCourseFormValues(course)}
        submitLabel="Save changes"
        requireChanges
        lockType={course.enrolledCount > 0}
        capacityHint={
          bookedSeats === null
            ? undefined
            : `${pluralize(bookedSeats, 'seat')} already booked or held. Capacity cannot go below that.`
        }
        onSubmit={async (payload) => {
          await updateCourse.mutateAsync(payload);
          toast.success('Course saved', 'Existing bookings keep the price they were booked at.');
          await navigate('/admin/courses');
        }}
      />
    </>
  );
}
