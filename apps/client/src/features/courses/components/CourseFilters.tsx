import { COURSE_TYPES, type CourseType } from '@app/shared';
import { Checkbox } from '@/components/ui/Checkbox';
import { SearchInput } from '@/components/ui/SearchInput';
import { cn } from '@/lib/cn';
import { COURSE_TYPE_LABEL } from './CourseTypeBadge';

export const COURSE_TYPE_OPTIONS = COURSE_TYPES.map((type) => ({
  value: type,
  label: COURSE_TYPE_LABEL[type],
}));

export interface CourseFilterValues {
  search?: string;
  type?: CourseType;
  upcoming?: boolean;
}

interface CourseFiltersProps {
  values: CourseFilterValues;
  onChange: (patch: CourseFilterValues) => void;
}

const TYPE_TABS: readonly { value: CourseType | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  ...COURSE_TYPES.map((type) => ({ value: type, label: `${COURSE_TYPE_LABEL[type]}s` })),
];

/** Type as pill tabs, then search and "upcoming only". */
export function CourseFilters({ values, onChange }: CourseFiltersProps) {
  return (
    <div role="search" className="flex flex-col gap-4 lg:flex-row lg:items-center">
      <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
        {TYPE_TABS.map((tab) => {
          const selected = values.type === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                onChange({ type: tab.value });
              }}
              className={cn(
                'rounded-full px-5 py-2 text-sm font-medium ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                selected
                  ? 'bg-ink text-white ring-ink'
                  : 'bg-white text-slate-600 ring-slate-200 hover:text-ink hover:ring-slate-300',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center lg:justify-end">
        <SearchInput
          label="Search courses"
          placeholder="Search by title or topic"
          value={values.search ?? ''}
          onDebouncedChange={(search) => {
            onChange({ search: search || undefined });
          }}
          className="flex-1 lg:max-w-sm"
        />
        <Checkbox
          label="Upcoming only"
          checked={values.upcoming ?? false}
          onChange={(event) => {
            onChange({ upcoming: event.target.checked || undefined });
          }}
          className="sm:pl-2"
        />
      </div>
    </div>
  );
}
