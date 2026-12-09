import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { z } from 'zod';

type QueryValue = string | number | boolean | undefined;

/** Parses the URL, dropping any parameter the schema rejects instead of failing the page. */
function parseLenient<T>(schema: z.ZodType<T>, raw: Record<string, string>): T {
  const input = { ...raw };
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const result = schema.safeParse(input);
    if (result.success) return result.data;
    const badKeys = new Set(result.error.issues.map((issue) => String(issue.path[0])));
    for (const key of badKeys) Reflect.deleteProperty(input, key);
  }
  return schema.parse({});
}

/**
 * List filters and the page number live in the URL (shareable, survive reloads, back button
 * works). Values are validated with the same shared Zod schema the server uses.
 */
export function useQueryParams<T extends { page: number }>(
  schema: z.ZodType<T>,
): [T, (patch: Partial<Record<keyof T, QueryValue>>) => void] {
  const [searchParams, setSearchParams] = useSearchParams();

  const query = useMemo(
    () => parseLenient(schema, Object.fromEntries(searchParams)),
    [schema, searchParams],
  );

  const update = useCallback(
    (patch: Partial<Record<keyof T, QueryValue>>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(patch) as [string, QueryValue][]) {
            if (value === undefined || value === '' || value === false) next.delete(key);
            else next.set(key, String(value));
          }
          // Any filter change starts again from the first page.
          if (!('page' in patch)) next.delete('page');
          if (next.get('page') === '1') next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return [query, update];
}
