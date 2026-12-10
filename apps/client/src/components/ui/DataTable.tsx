import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DataTableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: 'left' | 'right';
}

interface DataTableProps<T> {
  /** Describes the table for screen readers. */
  caption: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  /** Rendered in the last column on wide screens and at the bottom of each card on small ones. */
  rowActions?: (row: T) => ReactNode;
  /** Dims the rows while a newer page or filter result is loading. */
  isFetching?: boolean;
}

/**
 * The one table used by every admin and history view. When the table's own container is narrower than `4xl` (not the screen, so it also holds up beside the admin sidebar) each row is a
 * stacked card of label/value pairs so nothing scrolls sideways on a phone.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  rowActions,
  isFetching = false,
}: DataTableProps<T>) {
  return (
    <div
      className={cn('@container transition-opacity', isFetching && 'opacity-60')}
      aria-busy={isFetching || undefined}
    >
      <div className="hidden overflow-x-auto rounded-card border border-slate-200 bg-white shadow-card @4xl:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-slate-50">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={cn(
                    'px-4 py-3 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-slate-600 uppercase',
                    column.align === 'right' && 'text-right',
                  )}
                >
                  {column.header}
                </th>
              ))}
              {rowActions ? (
                <th scope="col" className="px-4 py-3 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={getRowId(row)} className="hover:bg-slate-50/60">
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      'px-4 py-3 align-top text-slate-700',
                      column.align === 'right' && 'text-right',
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
                {rowActions ? (
                  <td className="px-4 py-3 text-right align-top">
                    <div className="flex justify-end gap-2">{rowActions(row)}</div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 @4xl:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li
            key={getRowId(row)}
            className="rounded-card border border-slate-200 bg-white p-4 shadow-card"
          >
            <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-2 text-sm">
              {columns.map((column) => (
                <div key={column.id} className="contents">
                  <dt className="text-slate-500">{column.header}</dt>
                  <dd className="min-w-0 break-words text-slate-800">{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
            {rowActions ? (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {rowActions(row)}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
