import { ERROR_CODE } from '@app/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { isApiClientError } from '@/lib/apiError';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

interface QueryBoundaryProps<T> {
  query: UseQueryResult<T>;
  /** Usually a skeleton shaped like the content. */
  loading?: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** Shown instead of the generic error for a 404. */
  notFound?: ReactNode;
  errorTitle?: string;
  children: (data: T) => ReactNode;
}

/**
 * The one place that turns a query into loading, error (with retry), not found, empty or
 * content, so every data view handles all of them the same way.
 */
export function QueryBoundary<T>({
  query,
  loading,
  isEmpty,
  empty,
  notFound,
  errorTitle,
  children,
}: QueryBoundaryProps<T>) {
  if (query.isPending) return <>{loading ?? <LoadingState />}</>;

  if (query.isError) {
    if (notFound && isApiClientError(query.error, ERROR_CODE.NOT_FOUND)) return <>{notFound}</>;
    return (
      <ErrorState
        title={errorTitle}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isRetrying={query.isRefetching}
      />
    );
  }

  if (isEmpty?.(query.data) && empty) return <>{empty}</>;
  return <>{children(query.data)}</>;
}
