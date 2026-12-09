import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/cn';
import { buttonVariants, type ButtonVariantProps } from './Button';

type ButtonLinkProps = LinkProps & ButtonVariantProps;

/** A router link styled as a button, for navigation actions ("Pay now", "Browse courses"). */
export function ButtonLink({
  className,
  variant,
  size,
  shape,
  fullWidth,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size, shape, fullWidth }), className)}
      {...props}
    />
  );
}
