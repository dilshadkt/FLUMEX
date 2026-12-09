import { QueryClient } from '@tanstack/react-query';
import { isApiClientError } from './apiError';

const MAX_QUERY_RETRIES = 2;
const STALE_TIME_MS = 30_000;

/** Retries only failures that might succeed next time: network errors and 5xx, never 4xx. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  return !isApiClientError(error) || error.isInconclusive;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
}

export const queryClient = createQueryClient();
