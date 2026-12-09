import type { BookingDto } from '@app/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/apiError';
import { useCancelBooking } from '../hooks';

export function CancelBookingButton({ booking }: { booking: BookingDto }) {
  const [open, setOpen] = useState(false);
  const cancel = useCancelBooking();
  const toast = useToast();

  const handleConfirm = () => {
    cancel.mutate(booking.id, {
      onSuccess: () => {
        setOpen(false);
        toast.success('Booking cancelled', 'Your held seat has been released.');
      },
      onError: (error) => {
        setOpen(false);
        toast.error('Could not cancel the booking', errorMessage(error));
      },
    });
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          setOpen(true);
        }}
      >
        Cancel
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        onConfirm={handleConfirm}
        title="Cancel this booking?"
        description={
          <>
            Your held seat in <strong>{booking.course.title}</strong> will be released for someone
            else. You can book again later if seats are still available.
          </>
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        tone="danger"
        isLoading={cancel.isPending}
      />
    </>
  );
}
