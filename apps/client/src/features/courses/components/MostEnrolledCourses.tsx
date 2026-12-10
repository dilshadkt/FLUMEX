import { Link } from 'react-router';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { formatMoney, pluralize } from '@/lib/format';
import { useCourses } from '../hooks';
import { seatLevel } from '../rules';
import { CourseSection } from './CourseSection';
import { CourseThumbnail } from './CourseThumbnail';

const QUERY = { sort: 'enrolled' as const, upcoming: true, page: 1, limit: 5 };

interface MostEnrolledCoursesProps {
  /** For a narrow sidebar: no thumbnails, and titles wrap instead of being cut off. */
  compact?: boolean;
}

/** A ranked list of the open courses and upcoming workshops with the most learners. */
export function MostEnrolledCourses({ compact = false }: MostEnrolledCoursesProps) {
  const courses = useCourses(QUERY);

  return (
    <CourseSection
      title="Most enrolled"
      description="Where most learners are signing up."
      compact={compact}
    >
      <QueryBoundary
        query={courses}
        loading={
          <div role="status" aria-label="Loading courses">
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        }
        errorTitle="Could not load the most enrolled courses"
      >
        {(data) => {
          const ranked = data.items.filter((course) => course.enrolledCount > 0);
          if (ranked.length === 0) {
            return <p className="text-sm text-slate-600">No one has enrolled yet.</p>;
          }
          return (
            <ol className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {ranked.map((course, index) => (
                <li
                  key={course.id}
                  className={cn(
                    'relative flex items-center transition-colors focus-within:bg-sky-wash hover:bg-sky-wash',
                    compact ? 'gap-2 p-2.5 text-xs' : 'gap-3 p-3 text-sm sm:gap-4',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'shrink-0 text-center font-display font-semibold text-slate-400',
                      compact ? 'w-4 text-base' : 'w-6 text-xl',
                    )}
                  >
                    {index + 1}
                  </span>
                  {compact ? null : (
                    <CourseThumbnail
                      course={course}
                      className="hidden h-16 w-28 shrink-0 rounded-lg sm:block"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3
                      className={cn(
                        'font-medium text-ink',
                        compact ? 'line-clamp-2' : 'truncate text-base',
                      )}
                    >
                      <Link to={`/courses/${course.slug}`} className="after:absolute after:inset-0">
                        {course.title}
                      </Link>
                    </h3>
                    <p className="truncate text-slate-500">{course.instructor}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-slate-900">
                      {pluralize(course.enrolledCount, 'learner')}
                    </p>
                    <p className="text-slate-500">
                      {seatLevel(course) === 'sold_out'
                        ? 'Sold out'
                        : formatMoney(course.price, course.currency)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          );
        }}
      </QueryBoundary>
    </CourseSection>
  );
}
