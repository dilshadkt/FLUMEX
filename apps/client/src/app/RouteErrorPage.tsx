import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ErrorState } from '@/components/feedback/ErrorState';
import { ButtonLink } from '@/components/ui/ButtonLink';

/** Shown when a route fails to render or a lazy page chunk fails to load. */
export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'This page failed to load. A new version may have been deployed; reloading usually helps.';

  return (
    <div className="mx-auto max-w-lg p-6 pt-24">
      <ErrorState
        title="Something went wrong"
        message={message}
        onRetry={() => {
          window.location.reload();
        }}
        action={
          <ButtonLink to="/courses" variant="ghost">
            Go to courses
          </ButtonLink>
        }
      />
    </div>
  );
}
