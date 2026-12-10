import type { BookingDto } from '@app/shared';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { NotFoundPage } from '@/app/NotFoundPage';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Card } from '@/components/ui/Card';
import { DescriptionList } from '@/components/ui/DescriptionList';
import { Skeleton } from '@/components/ui/Skeleton';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import { COURSE_TYPE_LABEL } from '@/features/courses/components/CourseTypeBadge';
import { formatDateTime, formatDateTimeRange, formatMoney } from '@/lib/format';
import { useCheckout } from '../checkout/useCheckout';
import { CheckoutPanel } from '../components/CheckoutPanel';

export function CheckoutPage() {
  const { bookingId = '' } = useParams();
  const { bookingQuery, view, pay, isPayDisabled, refreshBooking } = useCheckout(bookingId);

  return (
    <>
      <PageHeader
        title="Checkout"
        eyebrow={
          <Link
            to="/profile/courses"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            My courses
          </Link>
        }
      />
      <QueryBoundary
        query={bookingQuery}
        loading={<CheckoutSkeleton />}
        errorTitle="Could not load this booking"
        notFound={
          <NotFoundPage
            title="Booking not found"
            headingLevel="h2"
            description="This booking does not exist or does not belong to your account."
          />
        }
      >
        {(booking) =>
          view ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
              <BookingSummary booking={booking} />
              <CheckoutPanel
                booking={booking}
                view={view}
                onPay={pay}
                isPayDisabled={isPayDisabled}
                onHoldExpired={refreshBooking}
                onCheckAgain={refreshBooking}
                isChecking={bookingQuery.isFetching}
              />
            </div>
          ) : null
        }
      </QueryBoundary>
    </>
  );
}

function BookingSummary({ booking }: { booking: BookingDto }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{COURSE_TYPE_LABEL[booking.course.type]}</p>
          <h2 className="text-lg font-semibold text-slate-900">
            <Link
              to={`/courses/${booking.course.slug}`}
              className="hover:text-brand-700 hover:underline"
            >
              {booking.course.title}
            </Link>
          </h2>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>
      <DescriptionList
        className="mt-4"
        items={[
          ...(booking.course.startDate === null
            ? [{ label: 'Access', value: 'Recorded video · watch anytime' }]
            : [
                {
                  label: 'When',
                  value: formatDateTimeRange(booking.course.startDate, booking.course.endDate),
                },
                { label: 'Where', value: booking.course.location ?? '–' },
                { label: 'Seats', value: '1' },
              ]),
          { label: 'Amount', value: formatMoney(booking.amount, booking.currency) },
          { label: 'Booked at', value: formatDateTime(booking.createdAt) },
          { label: 'Booking id', value: <code className="font-mono text-xs">{booking.id}</code> },
        ]}
      />
    </Card>
  );
}

function CheckoutSkeleton() {
  return (
    <div role="status" aria-label="Loading booking" className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <Skeleton className="h-80 w-full rounded-card" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}
