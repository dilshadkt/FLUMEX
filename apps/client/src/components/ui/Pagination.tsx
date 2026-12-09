import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

export function Pagination({
  page,
  limit,
  total,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / limit));
  if (total === 0) return null;

  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row"
    >
      <p aria-live="polite">
        Showing <span className="font-medium text-slate-900">{first}</span>–
        <span className="font-medium text-slate-900">{last}</span> of{' '}
        <span className="font-medium text-slate-900">{total}</span>
      </p>
      {pageCount > 1 ? (
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onPageChange(page - 1);
            }}
            disabled={disabled || page <= 1}
            leftIcon={<ChevronLeft className="size-4" aria-hidden="true" />}
          >
            Previous
          </Button>
          <span className="px-1">
            Page {page} of {pageCount}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              onPageChange(page + 1);
            }}
            disabled={disabled || page >= pageCount}
          >
            Next
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
