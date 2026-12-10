import { courseListQuerySchema } from '@app/shared';
import { SearchX } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Photo } from '@/features/landing/components/Photo';
import { pluralize } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { CourseCard } from '../components/CourseCard';
import { CourseFilters } from '../components/CourseFilters';
import { CourseGridSkeleton } from '../components/CourseGridSkeleton';
import { MostEnrolledCourses } from '../components/MostEnrolledCourses';
import { PopularCourses } from '../components/PopularCourses';
import { useCourses } from '../hooks';

const COURSES_PER_PAGE = 12;
const GRID_COLUMNS = 'grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5';

export function CoursesPage() {
  const [params, setParams] = useQueryParams(courseListQuerySchema);
  const query = { ...params, limit: COURSES_PER_PAGE };
  const courses = useCourses(query);
  const hasFilters = Boolean(params.search ?? params.type ?? params.upcoming);
  const listRef = useRef<HTMLElement>(null);

  const clearFilters = () => {
    setParams({ search: undefined, type: undefined, upcoming: undefined });
  };

  return (
    <>
      {/* React 19 hoists <title> into <head>. */}
      <title>Courses & workshops · Flumex</title>

      {/* A sky banner at the top of the panel, as on the profile and log in pages. */}
      <header className="-mx-1.5 -mt-1.5 grid overflow-hidden rounded-[1.5rem] bg-linear-to-b from-sky-deep via-sky-soft to-sky-wash sm:-mx-[1.375rem] sm:-mt-[1.375rem] lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="p-5 sm:px-7 sm:py-6">
          <p className="text-sm text-slate-600">
            <Link to="/" className="hover:text-ink hover:underline">
              Home
            </Link>{' '}
            <span aria-hidden="true">\</span> Courses
          </p>
          <h1 className="mt-1 font-display text-xl leading-tight font-semibold tracking-tight text-ink sm:text-2xl">
            All courses & workshops
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-700">
            Recorded courses you watch at your own pace, and live workshops with limited seats. Pay
            securely with Razorpay.
          </p>
        </div>
        {/* A tall portrait, cropped so he looks up over the bottom edge of the banner. */}
        <Photo
          slot="character-standing"
          eager
          fallback={null}
          className="hidden h-36 w-full self-end object-cover object-top lg:block"
        />
      </header>

      <div className="mt-5 space-y-8">
        <CourseFilters values={params} onChange={setParams} />

        {/* Hidden while filtering, so the results sit right under the filters. */}
        {hasFilters ? null : <PopularCourses compact />}

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_16rem]">
          {/* First in the page order, so small screens see it before the long list. */}
          <aside aria-label="Most enrolled courses" className="xl:col-start-2 xl:row-start-1">
            <div className="xl:sticky xl:top-28">
              <MostEnrolledCourses compact />
            </div>
          </aside>

          <section
            ref={listRef}
            aria-labelledby="all-courses-heading"
            className="min-w-0 scroll-mt-28 space-y-4 xl:col-start-1 xl:row-start-1"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="all-courses-heading" className="font-display text-lg font-semibold text-ink">
                Browse everything
              </h2>
              {courses.data ? (
                <p className="rounded-full bg-sky-wash px-3 py-1 text-xs text-slate-700">
                  {pluralize(courses.data.total, 'result')}
                </p>
              ) : null}
            </div>
            <QueryBoundary
              query={courses}
              loading={<CourseGridSkeleton count={10} className={GRID_COLUMNS} />}
              errorTitle="Could not load courses"
              isEmpty={(data) => data.items.length === 0}
              empty={
                <EmptyState
                  icon={SearchX}
                  title={hasFilters ? 'No courses match your filters' : 'No courses yet'}
                  description={
                    hasFilters
                      ? 'Try a different search or clear the filters.'
                      : 'New courses and workshops will appear here once they are published.'
                  }
                  action={
                    hasFilters ? (
                      <Button variant="secondary" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : null
                  }
                />
              }
            >
              {(data) => (
                <div className="space-y-6">
                  <div
                    className={
                      courses.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
                    }
                    aria-busy={courses.isPlaceholderData || undefined}
                  >
                    <ul className={GRID_COLUMNS}>
                      {data.items.map((course) => (
                        <li key={course.id} className="flex">
                          <CourseCard course={course} compact />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Pagination
                    page={data.page}
                    limit={data.limit}
                    total={data.total}
                    disabled={courses.isPlaceholderData}
                    onPageChange={(page) => {
                      setParams({ page });
                      // Back to the top of the list, not of the page.
                      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  />
                </div>
              )}
            </QueryBoundary>
          </section>
        </div>
      </div>
    </>
  );
}
