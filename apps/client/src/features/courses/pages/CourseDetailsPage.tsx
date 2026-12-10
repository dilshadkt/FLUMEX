import type { CourseDto } from '@app/shared';
import { ArrowLeft, CalendarDays, Clock, MapPin, PlayCircle } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '@/app/NotFoundPage';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTimeRange, formatMoney, formatSessionLength, pluralize } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { BookingPanel } from '../components/BookingPanel';
import { CourseThumbnail } from '../components/CourseThumbnail';
import {
  COURSE_TYPE_LABEL,
  COURSE_TYPE_NOUN,
  CourseTypeBadge,
} from '../components/CourseTypeBadge';
import { SeatIndicator } from '../components/SeatIndicator';
import { useCourse, useCourses } from '../hooks';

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

const chipClass = 'rounded-full bg-sky-wash px-3 py-1 text-xs font-medium text-slate-700';

function CourseDetails({ course }: { course: CourseDto }) {
  const now = useNow(60_000);
  // A recorded course has no date; a workshop is live between its start and end.
  const { startDate, endDate } = course;
  const isLive =
    startDate !== null &&
    endDate !== null &&
    Date.parse(startDate) <= now &&
    now < Date.parse(endDate);
  const length = startDate === null ? null : formatSessionLength(startDate, endDate);
  const kind = COURSE_TYPE_NOUN[course.type];

  return (
    <article>
      <title>{`${course.title} · Flumex`}</title>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-sm text-slate-500">
          <Link
            to="/courses"
            aria-label="Back to all courses"
            className="grid size-9 place-items-center rounded-full text-ink hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Link>
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="hover:text-ink">
                Home
              </Link>
            </li>
            <li aria-hidden="true">\</li>
            <li aria-current="page" className="text-ink">
              Course details
            </li>
          </ol>
        </nav>
        <ul className="flex flex-wrap gap-2">
          <li className={chipClass}>{COURSE_TYPE_LABEL[course.type]}</li>
          {course.location ? <li className={chipClass}>{course.location}</li> : null}
          <li className={chipClass}>
            {course.capacity === null ? 'Self-paced' : pluralize(course.capacity, 'seat')}
          </li>
        </ul>
      </div>

      {/*
        Three grid items so the booking card follows the title on phones (no scrolling past the
        description to book), while on large screens it is a sticky column beside both blocks.
      */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_21rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-8 lg:col-start-1">
          <div className="relative">
            <CourseThumbnail
              course={course}
              className="aspect-[16/8] max-h-[26rem] w-full rounded-[1.75rem]"
            />
            {startDate === null ? (
              <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-ink/85 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                <PlayCircle className="size-3.5" aria-hidden="true" />
                Recorded
              </span>
            ) : null}
            {isLive ? (
              <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold text-white">
                <span className="size-1.5 rounded-full bg-white" aria-hidden="true" />
                Live now
              </span>
            ) : null}
          </div>

          <header className="space-y-3">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {course.title}
            </h1>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              {startDate === null ? (
                <li className="flex items-center gap-2">
                  <PlayCircle className="size-4 text-brand-600" aria-hidden="true" />
                  Recorded video · watch anytime, at your own pace
                </li>
              ) : (
                <li className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-brand-600" aria-hidden="true" />
                  {formatDateTimeRange(startDate, endDate)}
                </li>
              )}
              {length ? (
                <li className="flex items-center gap-2">
                  <Clock className="size-4 text-brand-600" aria-hidden="true" />
                  {length}
                </li>
              ) : null}
              {course.location ? (
                <li className="flex items-center gap-2">
                  <MapPin className="size-4 text-brand-600" aria-hidden="true" />
                  {course.location}
                </li>
              ) : null}
              {/* Below lg the booking card, with the same count, comes straight after this list. */}
              <li className="hidden items-center gap-2 lg:flex [&_svg]:text-brand-600">
                <SeatIndicator course={course} />
              </li>
            </ul>
          </header>
        </div>

        <aside aria-label="Booking" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <BookingPanel course={course} />
        </aside>

        <div className="min-w-0 space-y-8 lg:col-start-1">
          <section
            aria-label="Instructor"
            className="flex items-center gap-3 border-y border-slate-100 py-4"
          >
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-full bg-sky-soft font-display text-lg font-semibold text-ink"
            >
              {course.instructor.charAt(0).toUpperCase()}
            </span>
            <div>
              <p className="font-medium text-ink">{course.instructor}</p>
              <p className="text-sm text-slate-500">Instructor</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <CourseTypeBadge type={course.type} />
            </div>
          </section>

          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className="font-display text-xl font-semibold text-ink">
              About this {kind}
            </h2>
            <p className="mt-3 leading-relaxed whitespace-pre-line text-slate-700">
              {course.description}
            </p>
          </section>
        </div>
      </div>

      <div className="mt-10 border-t border-slate-100 pt-8">
        <MoreToExplore currentId={course.id} />
      </div>
    </article>
  );
}

/** Other open courses and upcoming workshops, so the page leads somewhere once you have read this one. */
function MoreToExplore({ currentId }: { currentId: string }) {
  const { data } = useCourses({ page: 1, limit: 5, upcoming: true });
  const others = data?.items.filter((item) => item.id !== currentId).slice(0, 4) ?? [];
  if (others.length === 0) return null;

  return (
    <section aria-labelledby="more-heading">
      <div className="flex items-end justify-between gap-3">
        <h2 id="more-heading" className="font-display text-xl font-semibold text-ink">
          More to explore
        </h2>
        <Link
          to="/courses"
          className="text-sm font-medium text-ink underline-offset-4 hover:underline"
        >
          View all courses
        </Link>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {others.map((item) => (
          <li key={item.id}>
            <Link
              to={`/courses/${item.slug}`}
              className="flex h-full flex-col gap-1 rounded-2xl bg-sky-wash/70 p-4 ring-1 ring-slate-900/5 transition-colors hover:bg-sky-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="font-medium text-ink">{item.title}</span>
              <span className="text-sm text-slate-600">
                {COURSE_TYPE_LABEL[item.type]} · {formatMoney(item.price, item.currency)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CourseDetailsSkeleton() {
  return (
    <div role="status" aria-label="Loading course" className="space-y-6">
      <Skeleton className="h-9 w-1/2" />
      <div className="grid gap-8 lg:grid-cols-[1fr_21rem]">
        <div className="space-y-6">
          <Skeleton className="aspect-[16/8] w-full rounded-[1.75rem]" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-40 w-full rounded-card" />
        </div>
        <Skeleton className="h-64 w-full rounded-[1.75rem]" />
      </div>
    </div>
  );
}
