import { isRecordedType, type BookingDto } from '@app/shared';
import { CheckCircle2, CreditCard, PlayCircle, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { HoldCountdown } from '@/features/bookings/components/HoldCountdown';
import { BOOKING_STATUS_META } from '@/features/bookings/rules';
import { formatMoney } from '@/lib/format';
import type { CheckoutView } from '../checkout/checkoutMachine';

interface CheckoutPanelProps {
  booking: BookingDto;
  view: CheckoutView;
  onPay: () => void;
  isPayDisabled: boolean;
  onHoldExpired: () => void;
  onCheckAgain: () => void;
  isChecking: boolean;
}

/** The right-hand payment card: one rendering per checkout state. */
export function CheckoutPanel({
  booking,
  view,
  onPay,
  isPayDisabled,
  onHoldExpired,
  onCheckAgain,
  isChecking,
}: CheckoutPanelProps) {
  const amount = formatMoney(booking.amount, booking.currency);
  const courseLink = `/courses/${booking.course.slug}`;
  const showCountdown = !['confirmed', 'expired', 'closed'].includes(view.status);
  const showPayButton = ['idle', 'creating_order', 'payment_failed', 'dismissed', 'error'].includes(
    view.status,
  );

  return (
    <Card className="space-y-5 p-5">
      <div>
        <p className="text-sm text-slate-500">
          {view.status === 'confirmed' ? 'Amount paid' : 'Amount to pay'}
        </p>
        <p className="text-3xl font-semibold tracking-tight text-slate-900">{amount}</p>
      </div>

      {showCountdown ? (
        <HoldCountdown
          expiresAt={booking.expiresAt}
          recorded={isRecordedType(booking.course.type)}
          onExpire={onHoldExpired}
        />
      ) : null}

      {/* Status changes are announced to screen readers as they happen. */}
      <div aria-live="polite" className="space-y-4">
        <CheckoutStatus
          view={view}
          booking={booking}
          courseLink={courseLink}
          onCheckAgain={onCheckAgain}
          isChecking={isChecking}
        />
      </div>

      {showPayButton ? (
        <Button
          size="lg"
          fullWidth
          onClick={onPay}
          disabled={isPayDisabled}
          isLoading={view.status === 'creating_order'}
          leftIcon={<CreditCard className="size-5" aria-hidden="true" />}
        >
          {view.status === 'creating_order'
            ? 'Preparing payment…'
            : view.status === 'idle'
              ? `Pay ${amount}`
              : `Try again · ${amount}`}
        </Button>
      ) : null}

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <ShieldCheck className="size-4" aria-hidden="true" />
        Payments are processed by Razorpay (test mode) and verified by our server.
      </p>
    </Card>
  );
}

interface CheckoutStatusProps {
  view: CheckoutView;
  booking: BookingDto;
  courseLink: string;
  onCheckAgain: () => void;
  isChecking: boolean;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function CheckoutStatus({
  view,
  booking,
  courseLink,
  onCheckAgain,
  isChecking,
}: CheckoutStatusProps): ReactNode {
  // A recorded course has no seats: the order itself is what checkout holds.
  const recorded = isRecordedType(booking.course.type);
  const held = recorded ? 'your order' : 'your seat';
  switch (view.status) {
    case 'idle':
    case 'creating_order':
      return null;
    case 'awaiting_payment':
      return <Progress label="Complete the payment in the Razorpay window…" />;
    case 'verifying':
      return <Progress label="Verifying your payment…" />;
    case 'verified':
    case 'confirming':
      return (
        <div className="space-y-2">
          <Progress label="Confirming your payment…" />
          <p className="text-sm text-slate-600">
            This usually takes a few seconds. You can stay on this page.
          </p>
        </div>
      );
    case 'still_processing':
      return (
        <Alert
          tone="warning"
          title="Your payment is still processing"
          action={
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={onCheckAgain} isLoading={isChecking}>
                Check again
              </Button>
              <ButtonLink to="/profile/courses" size="sm" variant="ghost">
                Go to My courses
              </ButtonLink>
            </div>
          }
        >
          {recorded
            ? 'We have not received the final confirmation yet. It will be confirmed automatically. Check My courses in a few minutes.'
            : 'We have not received the final confirmation yet. It will be confirmed automatically, or refunded if the seat could not be kept. Check My courses in a few minutes.'}
        </Alert>
      );
    case 'confirmed':
      if (recorded) {
        return (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-control border border-success-200 bg-success-50 p-4 text-success-800">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Course unlocked</p>
                <p className="text-sm">
                  Your payment was received. Start watching whenever you like.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink to={`/learn/${booking.course.slug}`}>
                <PlayCircle className="size-4" aria-hidden="true" />
                Watch now
              </ButtonLink>
              <ButtonLink to="/profile/courses" variant="secondary">
                My courses
              </ButtonLink>
            </div>
          </div>
        );
      }
      return (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-control border border-success-200 bg-success-50 p-4 text-success-800">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Booking confirmed</p>
              <p className="text-sm">Your payment was received and your seat is reserved.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/profile/courses">My courses</ButtonLink>
            <ButtonLink to="/courses" variant="secondary">
              Browse more courses
            </ButtonLink>
          </div>
        </div>
      );
    case 'payment_failed':
      return (
        <Alert tone="danger" title="Payment failed">
          {view.message} You can try again while {held} is held
          {booking.paymentAttempts > 0 ? ` (attempts so far: ${booking.paymentAttempts})` : ''}.
        </Alert>
      );
    case 'dismissed':
      return (
        <Alert tone="info" title="Payment window closed">
          No payment was made. {capitalize(held)} is still held, so you can pay now.
        </Alert>
      );
    case 'error':
      return (
        <Alert tone="danger" title="Something went wrong">
          {view.message}
        </Alert>
      );
    case 'expired':
      return (
        <Alert
          tone="warning"
          title={recorded ? 'Your checkout expired' : 'Your seat hold expired'}
          action={<ButtonLink to={courseLink}>{recorded ? 'Buy again' : 'Book again'}</ButtonLink>}
        >
          {recorded
            ? 'Payment was not completed in time. You can start a new checkout from the course page.'
            : 'The seat was released because payment was not completed in time. If seats are still available you can book again.'}
        </Alert>
      );
    case 'closed':
      return (
        <Alert
          tone={view.bookingStatus === 'failed' ? 'danger' : 'info'}
          title={`Booking ${BOOKING_STATUS_META[view.bookingStatus].label.toLowerCase()}`}
          action={
            <ButtonLink to={courseLink} variant="secondary">
              View course
            </ButtonLink>
          }
        >
          {BOOKING_STATUS_META[view.bookingStatus].description}
        </Alert>
      );
  }
}

function Progress({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
      <Spinner className="size-5 text-brand-600" />
      {label}
    </p>
  );
}
