import { ERROR_CODE, type CourseVideoDto } from '@app/shared';
import { ArrowLeft, Lock, PlayCircle, VideoOff } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '@/app/NotFoundPage';
import { EmptyState } from '@/components/feedback/EmptyState';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/hooks';
import { isApiClientError } from '@/lib/apiError';
import { VideoPlayer } from '../components/VideoPlayer';
import { useCourseVideo } from '../hooks';

/** `/learn/:slug`: where a learner watches a recorded course they bought. */
export function WatchCoursePage() {
  const { slug = '' } = useParams();
  const video = useCourseVideo(slug);

  // Not bought yet: point to the course page to buy it, rather than a bare error.
  if (isApiClientError(video.error, ERROR_CODE.FORBIDDEN)) {
    return (
      <EmptyState
        headingLevel="h1"
        icon={Lock}
        title="Buy this course to watch it"
        description="The video unlocks as soon as your payment is confirmed."
        action={<ButtonLink to={`/courses/${slug}`}>View the course</ButtonLink>}
      />
    );
  }

  return (
    <QueryBoundary
      query={video}
      loading={<WatchSkeleton />}
      errorTitle="Could not load this video"
      notFound={
        <NotFoundPage
          title="Course not found"
          description="This course does not exist, or it has no video to watch."
        />
      }
    >
      {(data) => <Watch course={data} />}
    </QueryBoundary>
  );
}

function Watch({ course }: { course: CourseVideoDto }) {
  const { isAdmin } = useAuth();
  const back = isAdmin
    ? { to: '/admin/courses', label: 'Back to courses' }
    : { to: '/profile/courses', label: 'Back to my courses' };

  return (
    <article className="mx-auto max-w-5xl">
      <title>{`Watch: ${course.title} · Flumex`}</title>

      <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-sm text-slate-500">
        <Link
          to={back.to}
          aria-label={back.label}
          className="grid size-9 place-items-center rounded-full text-ink hover:bg-slate-100"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <ol className="flex min-w-0 items-center gap-2">
          <li>
            <Link to={back.to} className="hover:text-ink">
              {isAdmin ? 'Courses' : 'My courses'}
            </Link>
          </li>
          <li aria-hidden="true">\</li>
          <li aria-current="page" className="truncate text-ink">
            {course.title}
          </li>
        </ol>
      </nav>

      <div className="mt-5">
        {course.videoUrl ? (
          <VideoPlayer
            url={course.videoUrl}
            title={course.title}
            poster={course.thumbnailUrl}
            className="rounded-[1.75rem] shadow-float"
          />
        ) : (
          <div className="grid aspect-video place-content-center justify-items-center gap-2 rounded-[1.75rem] bg-slate-900 p-6 text-center text-slate-300">
            <VideoOff className="size-8" aria-hidden="true" />
            The video for this course is not ready yet. Check back soon.
          </div>
        )}
      </div>

      <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
            <PlayCircle className="size-4" aria-hidden="true" />
            Recorded course · watch at your own pace
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {course.title}
          </h1>
        </div>
        <ButtonLink to={`/courses/${course.slug}`} variant="secondary" shape="pill">
          Course page
        </ButtonLink>
      </header>

      <section
        aria-label="Instructor"
        className="mt-5 flex items-center gap-3 border-y border-slate-100 py-4"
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
      </section>

      <section aria-labelledby="about-heading" className="mt-6">
        <h2 id="about-heading" className="font-display text-xl font-semibold text-ink">
          About this course
        </h2>
        <p className="mt-3 leading-relaxed whitespace-pre-line text-slate-700">
          {course.description}
        </p>
      </section>
    </article>
  );
}

function WatchSkeleton() {
  return (
    <div role="status" aria-label="Loading video" className="mx-auto max-w-5xl space-y-6">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="aspect-video w-full rounded-[1.75rem]" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full rounded-card" />
    </div>
  );
}
