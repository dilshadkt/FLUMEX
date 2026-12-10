import { BOOKING_STATUSES, myBookingsQuerySchema, type BookingStatus } from '@app/shared';
import { Ticket } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Pagination } from '@/components/ui/Pagination';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { cn } from '@/lib/cn';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { BookedCourseCard } from '../components/BookedCourseCard';
import { BookedCourseGridSkeleton } from '../components/BookedCourseGridSkeleton';
import { useMyBookings } from '../hooks';
import { BOOKING_STATUS_META } from '../rules';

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
      <PageHeader
        title="My courses"
        description="Everything you have bought or booked, and its payment status."
      />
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
          loading={<BookedCourseGridSkeleton />}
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
                className={cn(
                  'grid gap-5 sm:grid-cols-2 lg:grid-cols-4',
                  bookings.isPlaceholderData && 'opacity-60',
                )}
                aria-busy={bookings.isPlaceholderData || undefined}
              >
                {data.items.map((booking) => (
                  <li key={booking.id}>
                    <BookedCourseCard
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
