import { setupWorker } from 'msw/browser';
import { env } from '@/lib/env';
import { handlers } from './handlers';

function requestOf(frameData: unknown): Request | null {
  if (typeof frameData !== 'object' || frameData === null || !('request' in frameData)) return null;
  return frameData.request instanceof Request ? frameData.request : null;
}

export async function startMockWorker(): Promise<void> {
  const worker = setupWorker(...handlers);
  await worker.start({
    // Warn about API calls that have no mock (a gap in the mock contract); let assets through.
    onUnhandledFrame({ frame, defaults }) {
      const request = requestOf(frame.data);
      if (request && new URL(request.url).pathname.startsWith(env.apiUrl)) defaults.warn();
    },
  });
}
