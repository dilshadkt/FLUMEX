import { isRecordedType, BOOKING_STATUS, PAGINATION, type BookingDto } from '@app/shared';
import { BookOpen, CalendarClock, Clock, GraduationCap, type LucideIcon } from 'lucide-react';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { BookedCourseCard } from '@/features/bookings/components/BookedCourseCard';
import { BookedCourseGridSkeleton } from '@/features/bookings/components/BookedCourseGridSkeleton';
import { HoldCountdown } from '@/features/bookings/components/HoldCountdown';
import { useMyBookings } from '@/features/bookings/hooks';
import { canPay, sessionState, sortBySchedule } from '@/features/bookings/rules';
import { CourseSection } from '@/features/courses/components/CourseSection';
import { formatDate } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';

const ENROLLED_SHOWN = 4;
const CONFIRMED_QUERY = {
  status: BOOKING_STATUS.CONFIRMED,
  page: 1,
  limit: PAGINATION.MAX_LIMIT,
};
const PENDING_QUERY = { status: BOOKING_STATUS.PENDING, page: 1, limit: 10 };

/** The user's side of the dashboard: unpaid holds first, then the numbers and their courses. */
export function EnrolledOverview() {
  const now = useNow(1000);
  const confirmed = useMyBookings(CONFIRMED_QUERY);
  const pending = useMyBookings(PENDING_QUERY);

  const holds = (pending.data?.items ?? []).filter((booking) => canPay(booking, now));
  const enrolled = sortBySchedule(confirmed.data?.items ?? [], now);
  const nextStart = enrolled.find((booking) => sessionState(booking.course, now) === 'upcoming')
    ?.course.startDate;

  return (
    <>
      {holds.map((booking) => (
        <PaymentReminder
          key={booking.id}
          booking={booking}
          onExpire={() => void pending.refetch()}
        />
      ))}

      <dl className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={GraduationCap}
          label="Enrolled courses"
          value={confirmed.data ? String(confirmed.data.total) : '–'}
        />
        <Stat
          icon={CalendarClock}
          label="Next session"
          value={nextStart ? formatDate(nextStart) : confirmed.data ? 'None yet' : '–'}
        />
        <Stat
          icon={Clock}
          label="Awaiting payment"
          value={pending.data ? String(holds.length) : '–'}
        />
      </dl>

      <CourseSection title="Your courses" link={{ to: '/profile/courses', label: 'View all' }}>
        <QueryBoundary
          query={confirmed}
          loading={<BookedCourseGridSkeleton />}
          errorTitle="Could not load your courses"
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={BookOpen}
              title="You are not enrolled in anything yet"
              description="Pick one of the popular courses below, or look through the full catalogue."
              action={<ButtonLink to="/courses">Browse courses</ButtonLink>}
            />
          }
        >
          {() => (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {enrolled.slice(0, ENROLLED_SHOWN).map((booking) => (
                <li key={booking.id}>
                  <BookedCourseCard
                    booking={booking}
                    headingLevel="h3"
                    onHoldExpired={() => void confirmed.refetch()}
                  />
                </li>
              ))}
            </ul>
          )}
        </QueryBoundary>
      </CourseSection>
    </>
  );
}

function PaymentReminder({ booking, onExpire }: { booking: BookingDto; onExpire: () => void }) {
  return (
    <Alert tone="warning" title={`Finish paying for ${booking.course.title}`}>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <HoldCountdown
          expiresAt={booking.expiresAt}
          recorded={isRecordedType(booking.course.type)}
          onExpire={onExpire}
        />
        <ButtonLink to={`/checkout/${booking.id}`} size="sm">
          Pay now
        </ButtonLink>
      </div>
    </Alert>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-wash text-ink">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="text-sm text-slate-500">{label}</dt>
        <dd className="font-display text-xl font-semibold text-ink">{value}</dd>
      </div>
    </div>
  );
}
