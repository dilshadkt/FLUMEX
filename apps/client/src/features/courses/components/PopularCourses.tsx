import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { cn } from '@/lib/cn';
import { useCourses } from '../hooks';
import { seatLevel } from '../rules';
import { CourseCard } from './CourseCard';
import { CourseGridSkeleton } from './CourseGridSkeleton';
import { CourseSection, type SectionLink } from './CourseSection';

const SHOWN = 3;
const SHOWN_COMPACT = 5;
/** One row at every width: hides the cards that would wrap onto a second one. */
const COMPACT_VISIBILITY = ['', '', '', 'md:max-lg:hidden', 'sm:max-2xl:hidden'];
// A few spare results, so there is still a full row after dropping the sold-out ones.
const QUERY = { sort: 'popular' as const, upcoming: true, page: 1, limit: 12 };

/** The courses most bought this month that can still be booked. */
export function PopularCourses({
  link,
  compact = false,
}: {
  link?: SectionLink;
  /** Four or five smaller cards in the row instead of three. */
  compact?: boolean;
}) {
  const courses = useCourses(QUERY);
  const shown = compact ? SHOWN_COMPACT : SHOWN;
  const columns = compact
    ? 'sm:gap-4 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5'
    : 'sm:gap-6 lg:grid-cols-3';

  return (
    <CourseSection
      title="Popular right now"
      description="What learners are signing up for this month."
      link={link}
      compact={compact}
    >
      <QueryBoundary
        query={courses}
        loading={<CourseGridSkeleton count={shown} className={compact ? columns : undefined} />}
        errorTitle="Could not load popular courses"
      >
        {(data) => {
          const open = data.items
            .filter((course) => seatLevel(course) !== 'sold_out')
            .slice(0, shown);
          if (open.length === 0) {
            return <p className="text-sm text-slate-600">No courses are open for booking.</p>;
          }
          return (
            // On phones the row swipes sideways, so the full list below is not pushed far down.
            <ul
              className={cn(
                'flex snap-x snap-mandatory gap-4 overflow-x-auto pt-1 pb-6 sm:grid sm:grid-cols-2 sm:overflow-visible sm:p-0',
                columns,
              )}
            >
              {open.map((course, index) => (
                <li
                  key={course.id}
                  className={cn(
                    'flex w-[85%] shrink-0 snap-start sm:w-auto',
                    compact && COMPACT_VISIBILITY[index],
                  )}
                >
                  <CourseCard course={course} headingLevel="h3" compact={compact} />
                </li>
              ))}
            </ul>
          );
        }}
      </QueryBoundary>
    </CourseSection>
  );
}
