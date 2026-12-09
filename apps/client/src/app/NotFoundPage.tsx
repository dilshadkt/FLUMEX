import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ButtonLink } from '@/components/ui/ButtonLink';

export function NotFoundPage({
  title = 'Page not found',
  description = 'The page you are looking for does not exist or has moved.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <EmptyState
      icon={Compass}
      title={title}
      description={description}
      action={<ButtonLink to="/courses">Browse courses</ButtonLink>}
      className="mx-auto max-w-xl"
    />
  );
}
