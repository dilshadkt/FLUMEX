import { AlertTriangle, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { errorMessage } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { Button } from '../ui/Button';

interface ErrorStateProps {
  title?: string;
  error?: unknown;
  /** Overrides the message taken from `error`. */
  message?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  error,
  message,
  onRetry,
  isRetrying = false,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center rounded-card border border-danger-200 bg-danger-50 px-6 py-10 text-center',
        className,
      )}
    >
      <AlertTriangle className="size-8 text-danger-600" aria-hidden="true" />
      <h2 className="mt-3 text-base font-semibold text-danger-800">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-danger-700">
        {message ?? (error ? errorMessage(error) : 'Please try again.')}
      </p>
      {onRetry || action ? (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {onRetry ? (
            <Button
              variant="secondary"
              onClick={onRetry}
              isLoading={isRetrying}
              leftIcon={<RotateCw className="size-4" aria-hidden="true" />}
            >
              Try again
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}
