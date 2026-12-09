import { X } from 'lucide-react';
import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type DialogSize = 'sm' | 'md' | 'lg';
type DialogPlacement = 'center' | 'right';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: DialogSize;
  /** `right` renders a full-height side drawer. */
  placement?: DialogPlacement;
  /** Set to false while an action is running so Esc and backdrop clicks cannot close it. */
  dismissible?: boolean;
}

const SIZE_CLASS: Record<DialogSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

const PLACEMENT_CLASS: Record<DialogPlacement, string> = {
  center: 'm-auto w-[calc(100%-2rem)] rounded-card animate-fade-in',
  right:
    'ml-auto mr-0 my-0 h-dvh max-h-dvh w-full rounded-none sm:rounded-l-card animate-slide-in-right',
};

/**
 * Built on the native `<dialog>` element: `showModal()` traps focus, makes the page behind it
 * inert, closes on Esc and returns focus to the trigger when it closes.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  placement = 'center',
  dismissible = true,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    // A click on the dialog element itself (not its content) is a click on the backdrop.
    if (dismissible && event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={handleBackdropClick}
      className={cn(
        'bg-white p-0 text-slate-900 shadow-overlay',
        placement === 'center' && SIZE_CLASS[size],
        placement === 'right' && 'sm:max-w-md',
        PLACEMENT_CLASS[placement],
      )}
    >
      {open ? (
        <div className={cn('flex flex-col', placement === 'right' && 'h-full')}>
          <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div className="space-y-1">
              <h2 id={titleId} className="text-lg font-semibold">
                {title}
              </h2>
              {description ? (
                <div id={descriptionId} className="text-sm text-slate-600">
                  {description}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={!dismissible}
              className="-mr-1 rounded-control p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </header>
          {children ? (
            <div className={cn('px-5 py-4', placement === 'right' && 'flex-1 overflow-y-auto')}>
              {children}
            </div>
          ) : null}
          {footer ? (
            <footer className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:justify-end">
              {footer}
            </footer>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
