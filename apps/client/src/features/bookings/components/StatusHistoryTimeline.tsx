import type { BookingStatusChangeDto } from '@app/shared';
import { formatDateTime } from '@/lib/format';
import { BOOKING_STATUS_META } from '../rules';
import { BookingStatusBadge } from './BookingStatusBadge';

const SOURCE_LABEL: Record<BookingStatusChangeDto['source'], string> = {
  user: 'User',
  admin: 'Admin',
  checkout: 'Checkout verify',
  webhook: 'Razorpay webhook',
  reconciliation: 'Reconciliation',
  expiry_job: 'Expiry job',
};

/** Every status change of a booking, oldest first, with who or what caused it. */
export function StatusHistoryTimeline({ history }: { history: readonly BookingStatusChangeDto[] }) {
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-5">
      {history.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="relative">
          <span
            className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-brand-500 ring-4 ring-white"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {entry.from ? (
              <>
                <span className="text-slate-500">{BOOKING_STATUS_META[entry.from].label}</span>
                <span aria-label="to">→</span>
              </>
            ) : (
              <span className="text-slate-500">Created as</span>
            )}
            <BookingStatusBadge status={entry.to} />
          </div>
          <p className="mt-1 text-sm text-slate-700">{entry.reason}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatDateTime(entry.at)} · {SOURCE_LABEL[entry.source]}
          </p>
        </li>
      ))}
    </ol>
  );
}
