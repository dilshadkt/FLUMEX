import type { BookingStatus } from '@app/shared';
import { Badge } from '@/components/ui/Badge';
import { BOOKING_STATUS_META } from '../rules';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { label, tone, icon: Icon } = BOOKING_STATUS_META[status];
  return (
    <Badge tone={tone}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </Badge>
  );
}
