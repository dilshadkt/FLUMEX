import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60',
  {
    variants: {
      variant: {
        primary:
          'bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:outline-brand-600',
        secondary:
          'border border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-50 focus-visible:outline-brand-600',
        ghost: 'text-slate-700 hover:bg-slate-100 focus-visible:outline-brand-600',
        danger:
          'bg-danger-600 text-white shadow-sm hover:bg-danger-700 focus-visible:outline-danger-600',
        /** The landing page's black call to action with its soft drop shadow. */
        dark: 'bg-ink text-white shadow-cta hover:bg-slate-800 focus-visible:outline-ink',
        /** White outlined pill that fills black on hover, e.g. "Join course". */
        outline:
          'border border-slate-200 bg-white text-ink hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-ink',
      },
      shape: {
        rounded: '',
        pill: 'rounded-full',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
      },
      fullWidth: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md', shape: 'rounded' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonVariantProps {
  /** Disables the button and shows a spinner, so a mutation cannot be sent twice. */
  isLoading?: boolean;
  leftIcon?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  shape,
  fullWidth,
  isLoading = false,
  leftIcon,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, shape, fullWidth }), className)}
      disabled={Boolean(disabled) || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <Spinner /> : leftIcon}
      {children}
    </button>
  );
}
