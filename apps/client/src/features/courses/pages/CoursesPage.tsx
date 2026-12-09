import { courseListQuerySchema } from '@app/shared';
import { SearchX } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { pluralize } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { CourseCard } from '../components/CourseCard';
import { CourseFilters } from '../components/CourseFilters';
import { CourseGridSkeleton } from '../components/CourseGridSkeleton';
import { useCourses } from '../hooks';

const COURSES_PER_PAGE = 12;

export function CoursesPage() {
  const [params, setParams] = useQueryParams(courseListQuerySchema);
  const query = { ...params, limit: COURSES_PER_PAGE };
  const courses = useCourses(query);
  const hasFilters = Boolean(params.search ?? params.type ?? params.upcoming);

  const clearFilters = () => {
    setParams({ search: undefined, type: undefined, upcoming: undefined });
  };

  return (
    <>
      <header className="mb-6 space-y-2">
        {/* React 19 hoists <title> into <head>. */}
        <title>Courses & workshops · Flumex</title>
        <p className="text-sm text-slate-500">
          Home <span aria-hidden="true">\</span> Courses
        </p>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            All courses & workshops
          </h1>
          {courses.data ? (
            <p className="rounded-full bg-sky-wash px-4 py-1.5 text-sm text-slate-700">
              {pluralize(courses.data.total, 'session')}
            </p>
          ) : null}
        </div>
        <p className="max-w-xl text-slate-600">
          Pick a session, hold your seat and pay securely with Razorpay.
        </p>
      </header>
      <div className="space-y-6">
        <CourseFilters values={params} onChange={setParams} />
        <QueryBoundary
          query={courses}
          loading={<CourseGridSkeleton />}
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
                className={courses.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
                aria-busy={courses.isPlaceholderData || undefined}
              >
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((course) => (
                    <li key={course.id} className="flex">
                      <div className="w-full">
                        <CourseCard course={course} />
                      </div>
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
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </QueryBoundary>
      </div>
    </>
  );
}
