import { FlaskConical } from 'lucide-react';
import { env } from '@/lib/env';

/** Makes it obvious when the app talks to the in-browser mock API instead of the server. */
export function MockModeBanner() {
  if (!env.useMocks) return null;
  return (
    <div className="bg-warning-100 text-warning-800">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-1.5 text-xs sm:px-6">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <FlaskConical className="size-3.5" aria-hidden="true" />
          Mock mode: data lives in this browser and payments are simulated.
        </span>
        <button
          type="button"
          className="underline underline-offset-2 hover:no-underline"
          onClick={() => {
            void import('@/mocks/db').then(({ resetMockDb }) => {
              resetMockDb();
              window.location.assign('/');
            });
          }}
        >
          Reset demo data
        </button>
      </div>
    </div>
  );
}
