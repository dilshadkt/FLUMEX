import { isRecordedType, BOOKING_STATUS, type BookingDto } from '@app/shared';
import { CalendarDays, CheckCircle2, PlayCircle } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { CourseThumbnail } from '@/features/courses/components/CourseThumbnail';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { canCancel, canPay, sessionState } from '../rules';
import { BookingStatusBadge } from './BookingStatusBadge';
import { CancelBookingButton } from './CancelBookingButton';
import { HoldCountdown } from './HoldCountdown';

interface BookedCourseCardProps {
  booking: BookingDto;
  onHoldExpired: () => void;
  /** Matches the page outline: `h3` when the cards sit under a section heading. */
  headingLevel?: 'h2' | 'h3';
}

/**
 * A course the user has booked: what it is, when it happens (or that it is recorded) and what
 * they can do next. A paid recorded course leads straight to its video.
 */
export function BookedCourseCard({
  booking,
  onHoldExpired,
  headingLevel: Heading = 'h2',
}: BookedCourseCardProps) {
  const now = useNow(1000);
  const payable = canPay(booking, now);
  const { course } = booking;
  const session = sessionState(course, now);
  const watchable = session === 'on_demand' && booking.status === BOOKING_STATUS.CONFIRMED;
  const coursePath = watchable ? `/learn/${course.slug}` : `/courses/${course.slug}`;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-float">
      {/* The title below is the accessible link; this one only widens the click target. */}
      <Link to={coursePath} tabIndex={-1} aria-hidden="true">
        <CourseThumbnail course={course} className="aspect-[16/9]" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Heading className="line-clamp-2 font-display text-lg leading-snug font-semibold text-ink">
          <Link to={coursePath} className="hover:underline">
            {course.title}
          </Link>
        </Heading>
        <p className="truncate text-sm text-slate-500">{course.instructor}</p>
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          {course.startDate === null ? (
            <>
              <PlayCircle className="size-4 shrink-0" aria-hidden="true" />
              Recorded · watch anytime
            </>
          ) : (
            <>
              {session === 'ended' ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              )}
              {session === 'upcoming' ? 'Starts ' : session === 'live' ? 'Started ' : 'Held '}
              {formatDateTime(course.startDate)}
            </>
          )}
        </p>

        <div className="mt-auto space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <BookingStatusBadge status={booking.status} />
            <span className="text-sm font-semibold text-slate-900">
              {formatMoney(booking.amount, booking.currency)}
            </span>
          </div>
          {payable ? (
            <HoldCountdown
              expiresAt={booking.expiresAt}
              recorded={isRecordedType(booking.course.type)}
              onExpire={onHoldExpired}
            />
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {watchable ? (
              <ButtonLink to={coursePath} size="sm">
                <PlayCircle className="size-4" aria-hidden="true" />
                Watch now
              </ButtonLink>
            ) : null}
            {payable ? (
              <ButtonLink to={`/checkout/${booking.id}`} size="sm">
                Pay now
              </ButtonLink>
            ) : (
              <ButtonLink to={`/checkout/${booking.id}`} variant="secondary" size="sm">
                View booking
              </ButtonLink>
            )}
            {canCancel(booking) ? <CancelBookingButton booking={booking} /> : null}
          </div>
        </div>
      </div>
    </article>
  );
}
