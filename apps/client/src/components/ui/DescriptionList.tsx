import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DescriptionItem {
  label: string;
  value: ReactNode;
}

export function DescriptionList({
  items,
  className,
}: {
  items: readonly DescriptionItem[];
  className?: string;
}) {
  return (
    <dl className={cn('divide-y divide-slate-100 text-sm', className)}>
      {items.map((item) => (
        <div key={item.label} className="flex justify-between gap-4 py-2.5">
          <dt className="text-slate-500">{item.label}</dt>
          <dd className="text-right font-medium text-slate-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
