import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

/** Calls the latest `callback` once calls have stopped for `delayMs`. */
export function useDebouncedCallback<A extends unknown[]>(
  callback: (...args: A) => void,
  delayMs: number,
): (...args: A) => void {
  const callbackRef = useRef(callback);
  const timerRef = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(
    () => () => {
      window.clearTimeout(timerRef.current);
    },
    [],
  );

  return useMemo(
    () =>
      (...args: A) => {
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          callbackRef.current(...args);
        }, delayMs);
      },
    [delayMs],
  );
}
