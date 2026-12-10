import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ButtonLink } from '@/components/ui/ButtonLink';

/** A 404. It is the page's main heading unless the page already has one (`headingLevel="h2"`). */
export function NotFoundPage({
  title = 'Page not found',
  description = 'The page you are looking for does not exist or has moved.',
  headingLevel = 'h1',
}: {
  title?: string;
  description?: string;
  headingLevel?: 'h1' | 'h2';
}) {
  return (
    <EmptyState
      headingLevel={headingLevel}
      icon={Compass}
      title={title}
      description={description}
      action={<ButtonLink to="/courses">Browse courses</ButtonLink>}
      className="mx-auto max-w-xl"
    />
  );
}
