import type { CourseDto } from '@app/shared';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '@/app/NotFoundPage';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Card } from '@/components/ui/Card';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTimeRange, pluralize } from '@/lib/format';
import { BookingPanel } from '../components/BookingPanel';
import { CourseThumbnail } from '../components/CourseThumbnail';
import { COURSE_TYPE_LABEL, CourseTypeBadge } from '../components/CourseTypeBadge';
import { useCourse } from '../hooks';

export function CourseDetailsPage() {
  const { slug = '' } = useParams();
  const course = useCourse(slug);

  return (
    <QueryBoundary
      query={course}
      loading={<CourseDetailsSkeleton />}
      errorTitle="Could not load this course"
      notFound={
        <NotFoundPage
          title="Course not found"
          description="This course does not exist or is no longer available."
        />
      }
    >
      {(data) => <CourseDetails course={data} />}
    </QueryBoundary>
  );
}

function CourseDetails({ course }: { course: CourseDto }) {
  return (
    <>
      <PageHeader
        title={course.title}
        eyebrow={
          <Link
            to="/courses"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            All courses
          </Link>
        }
        description={<CourseTypeBadge type={course.type} />}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <CourseThumbnail course={course} className="aspect-[21/9] rounded-card" />
          <Card className="p-5">
            <h2 className="text-base font-semibold text-slate-900">
              About this {COURSE_TYPE_LABEL[course.type].toLowerCase()}
            </h2>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-slate-700">
              {course.description}
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="text-base font-semibold text-slate-900">Details</h2>
            <DescriptionList
              className="mt-2"
              items={[
                { label: 'When', value: formatDateTimeRange(course.startDate, course.endDate) },
                { label: 'Where', value: course.location },
                { label: 'Instructor', value: course.instructor },
                { label: 'Capacity', value: pluralize(course.capacity, 'seat') },
              ]}
            />
          </Card>
        </div>
        <aside aria-label="Booking">
          <BookingPanel course={course} />
        </aside>
      </div>
    </>
  );
}

function CourseDetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading course" className="space-y-6">
      <Skeleton className="h-9 w-2/3" />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Skeleton className="aspect-[21/9] w-full rounded-card" />
          <Skeleton className="h-40 w-full rounded-card" />
        </div>
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    </div>
  );
}
