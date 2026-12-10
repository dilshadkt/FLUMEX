import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';

interface CourseGridSkeletonProps {
  count?: number;
  /** Replaces the default grid columns, to match the grid it stands in for. */
  className?: string;
}

export function CourseGridSkeleton({ count = 6, className }: CourseGridSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading courses"
      className={cn('grid gap-6 sm:grid-cols-2 lg:grid-cols-3', className)}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-card border border-slate-200 bg-white">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="space-y-3 p-5">
            <div className="flex justify-between">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-6 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
