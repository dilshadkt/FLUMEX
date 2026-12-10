import {
  adminBookingsQuerySchema,
  BOOKING_STATUSES,
  PAGINATION,
  type AdminBookingDto,
  type BookingStatus,
} from '@app/shared';
import { History } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Button } from '@/components/ui/Button';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import { StatusHistoryTimeline } from '@/features/bookings/components/StatusHistoryTimeline';
import { BOOKING_STATUS_META } from '@/features/bookings/rules';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { useAdminCourses } from '../courses/hooks';
import { useAdminBookings } from './hooks';

const STATUS_OPTIONS = BOOKING_STATUSES.map((status) => ({
  value: status,
  label: BOOKING_STATUS_META[status].label,
}));

const COURSE_OPTIONS_QUERY = { page: 1, limit: PAGINATION.MAX_LIMIT } as const;

const isBookingStatus = (value: string): value is BookingStatus =>
  (BOOKING_STATUSES as readonly string[]).includes(value);

const COLUMNS: DataTableColumn<AdminBookingDto>[] = [
  {
    id: 'created',
    header: 'Booked',
    className: 'whitespace-nowrap',
    cell: (booking) => formatDateTime(booking.createdAt),
  },
  {
    id: 'user',
    header: 'User',
    cell: (booking) => (
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{booking.user.name}</p>
        <p className="truncate text-xs text-slate-500">{booking.user.email}</p>
      </div>
    ),
  },
  { id: 'course', header: 'Course', cell: (booking) => booking.course.title },
  {
    id: 'amount',
    header: 'Amount',
    align: 'right',
    cell: (booking) => formatMoney(booking.amount, booking.currency),
  },
  {
    id: 'status',
    header: 'Status',
    cell: (booking) => <BookingStatusBadge status={booking.status} />,
  },
  {
    id: 'updated',
    header: 'Last change',
    className: 'whitespace-nowrap',
    cell: (booking) => formatDateTime(booking.updatedAt),
  },
];

export function AdminBookingsPage() {
  const [query, setQuery] = useQueryParams(adminBookingsQuerySchema);
  const bookings = useAdminBookings(query);
  const courses = useAdminCourses(COURSE_OPTIONS_QUERY);
  const [selected, setSelected] = useState<AdminBookingDto | null>(null);

  const courseOptions = (courses.data?.items ?? []).map((course) => ({
    value: course.id,
    label: course.title,
  }));

  return (
    <>
      <PageHeader
        title="Bookings"
        description="All bookings across courses, with their full status history."
      />
      <div className="space-y-4">
        <div
          role="search"
          className="grid gap-3 rounded-card border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-2 xl:grid-cols-5"
        >
          <FormField label="Status">
            <Select
              placeholder="All statuses"
              options={STATUS_OPTIONS}
              value={query.status ?? ''}
              onChange={(event) => {
                const { value } = event.target;
                setQuery({ status: isBookingStatus(value) ? value : undefined });
              }}
            />
          </FormField>
          <FormField label="Course">
            <Select
              placeholder={courses.isPending ? 'Loading…' : 'All courses'}
              options={courseOptions}
              value={query.courseId ?? ''}
              onChange={(event) => {
                setQuery({ courseId: event.target.value || undefined });
              }}
            />
          </FormField>
          <FormField label="User email">
            <SearchInput
              type="email"
              placeholder="name@example.com"
              value={query.email ?? ''}
              onDebouncedChange={(email) => {
                setQuery({ email });
              }}
            />
          </FormField>
          <FormField label="From">
            <Input
              type="date"
              value={query.from ?? ''}
              max={query.to}
              onChange={(event) => {
                setQuery({ from: event.target.value });
              }}
            />
          </FormField>
          <FormField label="To">
            <Input
              type="date"
              value={query.to ?? ''}
              min={query.from}
              onChange={(event) => {
                setQuery({ to: event.target.value });
              }}
            />
          </FormField>
        </div>

        <QueryBoundary
          query={bookings}
          loading={<TableSkeleton />}
          errorTitle="Could not load bookings"
          isEmpty={(data) => data.items.length === 0}
          empty={<EmptyState title="No bookings found" description="Try different filters." />}
        >
          {(data) => (
            <div className="space-y-6">
              <DataTable
                caption="Bookings"
                columns={COLUMNS}
                rows={data.items}
                getRowId={(booking) => booking.id}
                isFetching={bookings.isPlaceholderData}
                rowActions={(booking) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<History className="size-4" aria-hidden="true" />}
                    onClick={() => {
                      setSelected(booking);
                    }}
                  >
                    History
                  </Button>
                )}
              />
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
      </div>

      <Dialog
        open={selected !== null}
        onClose={() => {
          setSelected(null);
        }}
        placement="right"
        title="Booking details"
        description={selected?.course.title}
      >
        {selected ? <BookingDetails booking={selected} /> : null}
      </Dialog>
    </>
  );
}

function BookingDetails({ booking }: { booking: AdminBookingDto }) {
  return (
    <div className="space-y-6">
      <DescriptionList
        items={[
          { label: 'Status', value: <BookingStatusBadge status={booking.status} /> },
          { label: 'User', value: `${booking.user.name} (${booking.user.email})` },
          { label: 'Amount', value: formatMoney(booking.amount, booking.currency) },
          { label: 'Hold expires', value: formatDateTime(booking.expiresAt) },
          { label: 'Payment attempts', value: booking.paymentAttempts },
          {
            label: 'Razorpay order',
            value: booking.razorpayOrderId ? (
              <code className="font-mono text-xs">{booking.razorpayOrderId}</code>
            ) : (
              '—'
            ),
          },
          { label: 'Booking id', value: <code className="font-mono text-xs">{booking.id}</code> },
        ]}
      />
      <section>
        <h3 className="mb-4 text-sm font-semibold text-slate-900">Status history</h3>
        <StatusHistoryTimeline history={booking.statusHistory} />
      </section>
    </div>
  );
}
