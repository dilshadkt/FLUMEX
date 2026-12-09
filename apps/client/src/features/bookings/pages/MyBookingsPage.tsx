import {
  BOOKING_STATUSES,
  myBookingsQuerySchema,
  type BookingDto,
  type BookingStatus,
} from '@app/shared';
import { CalendarDays, Ticket } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { CancelBookingButton } from '../components/CancelBookingButton';
import { HoldCountdown } from '../components/HoldCountdown';
import { useMyBookings } from '../hooks';
import { BOOKING_STATUS_META, canCancel, canPay } from '../rules';

type StatusTab = BookingStatus | 'all';

const STATUS_TABS: TabItem<StatusTab>[] = [
  { value: 'all', label: 'All' },
  ...BOOKING_STATUSES.map((status) => ({
    value: status,
    label: BOOKING_STATUS_META[status].label,
  })),
];

export function MyBookingsPage() {
  const [query, setQuery] = useQueryParams(myBookingsQuerySchema);
  const bookings = useMyBookings(query);
  const tab: StatusTab = query.status ?? 'all';

  return (
    <>
      <PageHeader title="My bookings" description="Your seats, holds and their payment status." />
      <Tabs
        label="Filter bookings by status"
        items={STATUS_TABS}
        value={tab}
        onChange={(value) => {
          setQuery({ status: value === 'all' ? undefined : value });
        }}
      >
        <QueryBoundary
          query={bookings}
          loading={<BookingListSkeleton />}
          errorTitle="Could not load your bookings"
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={Ticket}
              title={tab === 'all' ? 'No bookings yet' : 'No bookings with this status'}
              description="Find a course or workshop you like and book a seat."
              action={<ButtonLink to="/courses">Browse courses</ButtonLink>}
            />
          }
        >
          {(data) => (
            <div className="space-y-6">
              <ul
                className={bookings.isPlaceholderData ? 'space-y-4 opacity-60' : 'space-y-4'}
                aria-busy={bookings.isPlaceholderData || undefined}
              >
                {data.items.map((booking) => (
                  <li key={booking.id}>
                    <BookingListItem
                      booking={booking}
                      onHoldExpired={() => void bookings.refetch()}
                    />
                  </li>
                ))}
              </ul>
              <Pagination
                page={data.page}
                limit={data.limit}
                total={data.total}
                disabled={bookings.isPlaceholderData}
                onPageChange={(page) => {
                  setQuery({ page });
                }}
              />
            </div>
          )}
        </QueryBoundary>
      </Tabs>
    </>
  );
}

function BookingListItem({
  booking,
  onHoldExpired,
}: {
  booking: BookingDto;
  onHoldExpired: () => void;
}) {
  const now = useNow(1000);
  const payable = canPay(booking, now);

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <BookingStatusBadge status={booking.status} />
          <span className="text-sm font-semibold text-slate-900">
            {formatMoney(booking.amount, booking.currency)}
          </span>
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          <Link
            to={`/courses/${booking.course.slug}`}
            className="hover:text-brand-700 hover:underline"
          >
            {booking.course.title}
          </Link>
        </h2>
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          <CalendarDays className="size-4" aria-hidden="true" />
          Starts {formatDateTime(booking.course.startDate)}
        </p>
        <p className="text-xs text-slate-500">
          Booked {formatDateTime(booking.createdAt)}
          {booking.confirmedAt ? ` · Confirmed ${formatDateTime(booking.confirmedAt)}` : ''}
          {booking.cancelledAt ? ` · Cancelled ${formatDateTime(booking.cancelledAt)}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
        {payable ? <HoldCountdown expiresAt={booking.expiresAt} onExpire={onHoldExpired} /> : null}
        <div className="flex flex-wrap gap-2">
          {payable ? (
            <ButtonLink to={`/checkout/${booking.id}`} size="sm">
              Pay now
            </ButtonLink>
          ) : (
            <ButtonLink to={`/checkout/${booking.id}`} variant="secondary" size="sm">
              View
            </ButtonLink>
          )}
          {canCancel(booking) ? <CancelBookingButton booking={booking} /> : null}
        </div>
      </div>
    </Card>
  );
}

function BookingListSkeleton() {
  return (
    <div role="status" aria-label="Loading bookings" className="space-y-4">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-32 w-full rounded-card" />
      ))}
    </div>
  );
}
