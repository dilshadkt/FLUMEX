import { ERROR_CODE, type CourseDto } from '@app/shared';
import { useNavigate } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/hooks';
import { useCreateBooking, useMyBookings } from '@/features/bookings/hooks';
import { findActiveBooking } from '@/features/bookings/rules';
import { isApiClientError, toApiClientError } from '@/lib/apiError';
import { formatMoney } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';
import { loginPathWithRedirect } from '@/lib/redirect';
import { getBookingCta, type BookingCta } from '../rules';
import { SeatIndicator } from './SeatIndicator';

const OWN_BOOKINGS_LOOKUP = { page: 1, limit: 10 } as const;

/** Price, seats and the "Book seat" button, whose label follows the user's booking state. */
export function BookingPanel({ course }: { course: CourseDto }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(30_000);
  const ownBookings = useMyBookings(
    { ...OWN_BOOKINGS_LOOKUP, courseId: course.id },
    { enabled: Boolean(user) },
  );
  const createBooking = useCreateBooking();

  const activeBooking = findActiveBooking(ownBookings.data?.items ?? [], now);
  const cta = getBookingCta({ course, isSignedIn: Boolean(user), activeBooking, now });
  const isCheckingOwnBooking = Boolean(user) && ownBookings.isPending;

  const handleBook = () => {
    createBooking.mutate(course.id, {
      onSuccess: (booking) => {
        void navigate(`/checkout/${booking.id}`);
      },
      onError: (error) => {
        const apiError = toApiClientError(error);
        if (isApiClientError(apiError, ERROR_CODE.ALREADY_BOOKED) && apiError.meta.bookingId) {
          toast.info('You already have a seat in this course');
          void navigate(`/checkout/${apiError.meta.bookingId}`);
          return;
        }
        toast.error('Could not book a seat', apiError.message);
      },
    });
  };

  return (
    <Card className="space-y-4 rounded-[1.75rem] border-slate-100 p-6 shadow-float lg:sticky lg:top-24">
      <div>
        <p className="text-sm text-slate-500">Price per seat</p>
        <p className="text-3xl font-semibold tracking-tight text-slate-900">
          {formatMoney(course.price, course.currency)}
        </p>
      </div>
      <SeatIndicator course={course} />
      {isCheckingOwnBooking ? (
        <Skeleton className="h-12 w-full" />
      ) : (
        <BookingAction
          cta={cta}
          courseSlug={course.slug}
          onBook={handleBook}
          isBooking={createBooking.isPending}
        />
      )}
      <p className="text-xs text-slate-500">
        Booking holds your seat for a few minutes while you pay. Unpaid holds are released
        automatically.
      </p>
    </Card>
  );
}

interface BookingActionProps {
  cta: BookingCta;
  courseSlug: string;
  onBook: () => void;
  isBooking: boolean;
}

function BookingAction({ cta, courseSlug, onBook, isBooking }: BookingActionProps) {
  switch (cta.kind) {
    case 'already_booked':
      return (
        <div className="space-y-3">
          <Alert tone="success" title="You're booked">
            Your seat is confirmed.
          </Alert>
          <ButtonLink to={`/checkout/${cta.bookingId}`} variant="secondary" size="lg" fullWidth>
            View booking
          </ButtonLink>
        </div>
      );
    case 'resume_payment':
      return (
        <div className="space-y-3">
          <Alert tone="warning" title="Seat on hold">
            Complete the payment before the hold expires.
          </Alert>
          <ButtonLink to={`/checkout/${cta.bookingId}`} size="lg" fullWidth>
            Resume payment
          </ButtonLink>
        </div>
      );
    case 'closed':
      return (
        <Button size="lg" fullWidth disabled>
          Booking closed
        </Button>
      );
    case 'sold_out':
      return (
        <Button size="lg" fullWidth disabled>
          Sold out
        </Button>
      );
    case 'login':
      return (
        <ButtonLink to={loginPathWithRedirect(`/courses/${courseSlug}`)} size="lg" fullWidth>
          Log in to book
        </ButtonLink>
      );
    case 'book':
      return (
        <Button size="lg" fullWidth onClick={onBook} isLoading={isBooking}>
          {isBooking ? 'Holding your seat…' : 'Book seat'}
        </Button>
      );
  }
}
