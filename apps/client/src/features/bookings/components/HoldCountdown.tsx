import { Timer } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';
import { formatCountdown } from '@/lib/format';
import { useNow } from '@/lib/hooks/useNow';

const URGENT_THRESHOLD_MS = 2 * 60 * 1000;

interface HoldCountdownProps {
  expiresAt: string;
  /** A recorded course has no seats: checkout holds the order instead. */
  recorded?: boolean;
  /** Called once when the hold reaches zero. */
  onExpire?: () => void;
  className?: string;
}

/** Time left on the hold. The server's `expiresAt` is the source of truth. */
export function HoldCountdown({
  expiresAt,
  recorded = false,
  onExpire,
  className,
}: HoldCountdownProps) {
  const held = recorded ? 'Order' : 'Seat';
  const now = useNow(1000);
  const remaining = Math.max(0, Date.parse(expiresAt) - now);
  const expired = remaining === 0;
  const notified = useRef(false);

  useEffect(() => {
    if (expired && !notified.current) {
      notified.current = true;
      onExpire?.();
    }
  }, [expired, onExpire]);

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-control px-3 py-1.5 text-sm font-medium',
        expired && 'bg-slate-100 text-slate-600',
        !expired && remaining <= URGENT_THRESHOLD_MS && 'bg-danger-50 text-danger-700',
        !expired && remaining > URGENT_THRESHOLD_MS && 'bg-warning-50 text-warning-800',
        className,
      )}
    >
      <Timer className="size-4" aria-hidden="true" />
      {expired ? (
        <span>{held} hold expired</span>
      ) : (
        <span>
          {held} held for{' '}
          <time
            role="timer"
            className="tabular-nums"
            dateTime={`PT${Math.ceil(remaining / 1000)}S`}
          >
            {formatCountdown(remaining)}
          </time>
        </span>
      )}
    </div>
  );
}
