import { cn } from '@/lib/cn';
import { Spinner } from '../ui/Spinner';

export function LoadingState({
  label = 'Loading…',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-center gap-3 py-12 text-sm text-slate-600',
        className,
      )}
    >
      <Spinner className="size-5 text-brand-600" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center">
      <LoadingState label={label} />
    </div>
  );
}
