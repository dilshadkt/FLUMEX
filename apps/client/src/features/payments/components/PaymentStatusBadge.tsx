import type { PaymentStatus } from '@app/shared';
import { Badge, type BadgeTone } from '@/components/ui/Badge';

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: BadgeTone }> = {
  created: { label: 'Created', tone: 'neutral' },
  authorized: { label: 'Authorized', tone: 'info' },
  captured: { label: 'Paid', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  refund_pending: { label: 'Refund pending', tone: 'warning' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { label, tone } = PAYMENT_STATUS_META[status];
  return <Badge tone={tone}>{label}</Badge>;
}
