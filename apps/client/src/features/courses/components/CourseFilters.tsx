import { COURSE_TYPES, type CourseType } from '@app/shared';
import { Checkbox } from '@/components/ui/Checkbox';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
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

function isCourseType(value: string): value is CourseType {
  return (COURSE_TYPES as readonly string[]).includes(value);
}

export function CourseFilters({ values, onChange }: CourseFiltersProps) {
  return (
    <div
      role="search"
      className="flex flex-col gap-3 rounded-card border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center"
    >
      <SearchInput
        label="Search courses"
        placeholder="Search by title or topic"
        value={values.search ?? ''}
        onDebouncedChange={(search) => {
          onChange({ search: search || undefined });
        }}
        className="flex-1"
      />
      <Select
        aria-label="Type"
        placeholder="All types"
        options={COURSE_TYPE_OPTIONS}
        value={values.type ?? ''}
        onChange={(event) => {
          const { value } = event.target;
          onChange({ type: isCourseType(value) ? value : undefined });
        }}
        className="sm:w-44"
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
  );
}
