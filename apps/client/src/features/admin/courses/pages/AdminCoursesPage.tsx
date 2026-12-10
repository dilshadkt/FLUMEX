import {
  adminCourseListQuerySchema,
  COURSE_STATUS,
  COURSE_STATUSES,
  COURSE_TYPES,
  ERROR_CODE,
  type AdminCourseDto,
  type CourseStatus,
  type CourseType,
} from '@app/shared';
import { LayoutGrid, List, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { useToast } from '@/components/ui/Toast';
import { COURSE_TYPE_OPTIONS } from '@/features/courses/components/CourseFilters';
import { CourseThumbnail } from '@/features/courses/components/CourseThumbnail';
import { COURSE_TYPE_LABEL } from '@/features/courses/components/CourseTypeBadge';
import { errorMessage, isApiClientError } from '@/lib/apiError';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { COURSE_STATUS_LABEL, CourseStatusBadge } from '../components/CourseStatusBadge';
import { useAdminCourses, useDeleteCourse, useSetCourseStatus } from '../hooks';

const STATUS_OPTIONS = COURSE_STATUSES.map((status) => ({
  value: status,
  label: COURSE_STATUS_LABEL[status],
}));

const isOneOf = <T extends string>(values: readonly T[], value: string): value is T =>
  (values as readonly string[]).includes(value);

const COLUMNS: DataTableColumn<AdminCourseDto>[] = [
  {
    id: 'title',
    header: 'Course',
    cell: (course) => (
      <div className="min-w-0">
        <Link
          to={`/admin/courses/${course.id}/edit`}
          className="font-medium text-slate-900 hover:underline"
        >
          {course.title}
        </Link>
        <p className="text-xs text-slate-500">/{course.slug}</p>
      </div>
    ),
  },
  { id: 'type', header: 'Type', cell: (course) => COURSE_TYPE_LABEL[course.type] },
  {
    id: 'start',
    header: 'Starts',
    className: 'whitespace-nowrap',
    cell: (course) =>
      course.startDate === null ? (
        <span className="text-slate-500">On demand</span>
      ) : (
        formatDateTime(course.startDate)
      ),
  },
  {
    id: 'price',
    header: 'Price',
    align: 'right',
    cell: (course) => formatMoney(course.price, course.currency),
  },
  {
    id: 'seats',
    header: 'Seats',
    align: 'right',
    className: 'whitespace-nowrap',
    cell: (course) =>
      course.capacity === null ? (
        <span className="block text-slate-500">
          No limit
          <span className="block text-xs tabular-nums">{course.enrolledCount} enrolled</span>
        </span>
      ) : (
        <span className="tabular-nums">
          {course.seatsAvailable} / {course.capacity}
        </span>
      ),
  },
  {
    id: 'status',
    header: 'Status',
    cell: (course) => <CourseStatusBadge status={course.status} />,
  },
];

type CoursesView = 'cards' | 'list';

const VIEW_OPTIONS: { value: CoursesView; label: string; icon: LucideIcon }[] = [
  { value: 'cards', label: 'Cards', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List },
];

const VIEW_STORAGE_KEY = 'flumex:admin-courses-view';

export function AdminCoursesPage() {
  const [query, setQuery] = useQueryParams(adminCourseListQuerySchema);
  const courses = useAdminCourses(query);
  const [courseToDelete, setCourseToDelete] = useState<AdminCourseDto | null>(null);
  const [view, setView] = useState<CoursesView>(() =>
    localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'cards',
  );

  const changeView = (next: CoursesView) => {
    setView(next);
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  };

  const courseActions = (course: AdminCourseDto) => (
    <>
      <ButtonLink
        to={`/admin/courses/${course.id}/edit`}
        variant="ghost"
        size="sm"
        aria-label={`Edit ${course.title}`}
      >
        <Pencil className="size-4" aria-hidden="true" />
        Edit
      </ButtonLink>
      <PublishToggle course={course} />
      <Button
        variant="ghost"
        size="sm"
        className="text-danger-700 hover:bg-danger-50"
        aria-label={`Delete ${course.title}`}
        leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
        onClick={() => {
          setCourseToDelete(course);
        }}
      >
        Delete
      </Button>
    </>
  );

  return (
    <>
      <PageHeader
        title="Courses"
        description="Create, edit and publish courses and workshops."
        actions={
          <>
            <ViewToggle value={view} onChange={changeView} />
            <ButtonLink to="/admin/courses/new">
              <Plus className="size-4" aria-hidden="true" />
              New course
            </ButtonLink>
          </>
        }
      />
      <div className="space-y-4">
        <div
          role="search"
          className="grid gap-3 rounded-card border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-[1fr_10rem_10rem]"
        >
          <SearchInput
            label="Search courses"
            placeholder="Search by title"
            value={query.search ?? ''}
            onDebouncedChange={(search) => {
              setQuery({ search });
            }}
          />
          <Select
            aria-label="Status"
            placeholder="All statuses"
            options={STATUS_OPTIONS}
            value={query.status ?? ''}
            onChange={(event) => {
              const { value } = event.target;
              setQuery({
                status: isOneOf<CourseStatus>(COURSE_STATUSES, value) ? value : undefined,
              });
            }}
          />
          <Select
            aria-label="Type"
            placeholder="All types"
            options={COURSE_TYPE_OPTIONS}
            value={query.type ?? ''}
            onChange={(event) => {
              const { value } = event.target;
              setQuery({ type: isOneOf<CourseType>(COURSE_TYPES, value) ? value : undefined });
            }}
          />
        </div>

        <QueryBoundary
          query={courses}
          loading={<TableSkeleton />}
          errorTitle="Could not load courses"
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              title="No courses found"
              description="Change the filters or create a new course."
              action={<ButtonLink to="/admin/courses/new">New course</ButtonLink>}
            />
          }
        >
          {(data) => (
            <div className="space-y-6">
              {view === 'cards' ? (
                <CourseCards
                  courses={data.items}
                  isFetching={courses.isPlaceholderData}
                  actions={courseActions}
                />
              ) : (
                <DataTable
                  caption="Courses"
                  columns={COLUMNS}
                  rows={data.items}
                  getRowId={(course) => course.id}
                  isFetching={courses.isPlaceholderData}
                  rowActions={courseActions}
                />
              )}
              <Pagination
                page={data.page}
                limit={data.limit}
                total={data.total}
                disabled={courses.isPlaceholderData}
                onPageChange={(page) => {
                  setQuery({ page });
                }}
              />
            </div>
          )}
        </QueryBoundary>
      </div>

      <DeleteCourseDialog
        course={courseToDelete}
        onClose={() => {
          setCourseToDelete(null);
        }}
      />
    </>
  );
}

function ViewToggle({
  value,
  onChange,
}: {
  value: CoursesView;
  onChange: (value: CoursesView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="View as"
      className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 p-1"
    >
      {VIEW_OPTIONS.map(({ value: option, label, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => {
            onChange(option);
          }}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors',
            option === value ? 'bg-ink text-white' : 'text-slate-600 hover:text-ink',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function CourseCards({
  courses,
  isFetching,
  actions,
}: {
  courses: readonly AdminCourseDto[];
  isFetching: boolean;
  actions: (course: AdminCourseDto) => ReactNode;
}) {
  return (
    // Columns follow the space beside the sidebar, not the screen width.
    <div
      className={cn('@container transition-opacity', isFetching && 'opacity-60')}
      aria-busy={isFetching || undefined}
    >
      <ul
        aria-label="Courses"
        className="grid gap-3 @xl:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4"
      >
        {courses.map((course) => (
          <li
            key={course.id}
            className="flex min-w-0 flex-col rounded-card border border-slate-200 bg-white p-2 shadow-card"
          >
            <CourseThumbnail course={course} className="aspect-[16/9] rounded-lg" />
            <div className="flex flex-1 flex-col gap-3 px-1 pt-3 pb-1">
              <div className="flex items-center justify-between gap-2">
                <CourseStatusBadge status={course.status} />
                <span className="font-semibold text-ink">
                  {formatMoney(course.price, course.currency)}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base leading-snug font-semibold break-words text-ink">
                  <Link to={`/admin/courses/${course.id}/edit`} className="hover:underline">
                    {course.title}
                  </Link>
                </h2>
                <p className="truncate text-xs text-slate-500">/{course.slug}</p>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-slate-500">Type</dt>
                <dd className="text-slate-800">{COURSE_TYPE_LABEL[course.type]}</dd>
                <dt className="text-slate-500">Starts</dt>
                <dd className="text-slate-800">
                  {course.startDate === null ? 'On demand' : formatDateTime(course.startDate)}
                </dd>
                <dt className="text-slate-500">Seats</dt>
                <dd className="text-slate-800 tabular-nums">
                  {course.capacity === null
                    ? `No limit · ${course.enrolledCount} enrolled`
                    : `${course.seatsAvailable} / ${course.capacity}`}
                </dd>
              </dl>
              <div className="mt-auto flex flex-wrap justify-between gap-1 border-t border-slate-100 pt-2">
                {actions(course)}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PublishToggle({ course }: { course: AdminCourseDto }) {
  const setStatus = useSetCourseStatus();
  const toast = useToast();
  const isPublished = course.status === COURSE_STATUS.PUBLISHED;
  const nextStatus = isPublished ? COURSE_STATUS.UNPUBLISHED : COURSE_STATUS.PUBLISHED;

  return (
    <Button
      variant="secondary"
      size="sm"
      className="min-w-24"
      isLoading={setStatus.isPending}
      onClick={() => {
        setStatus.mutate(
          { id: course.id, status: nextStatus },
          {
            onSuccess: () => {
              toast.success(isPublished ? 'Course unpublished' : 'Course published', course.title);
            },
            onError: (error) => {
              toast.error('Could not change the status', errorMessage(error));
            },
          },
        );
      }}
    >
      {isPublished ? 'Unpublish' : 'Publish'}
    </Button>
  );
}

function DeleteCourseDialog({
  course,
  onClose,
}: {
  course: AdminCourseDto | null;
  onClose: () => void;
}) {
  const deleteCourse = useDeleteCourse();
  const toast = useToast();

  const close = () => {
    deleteCourse.reset();
    onClose();
  };

  // A course that ever had a booking cannot be deleted (409): explain and offer unpublishing.
  const hasBookingsConflict = isApiClientError(deleteCourse.error, ERROR_CODE.CONFLICT);

  return (
    <ConfirmDialog
      open={course !== null}
      onClose={close}
      onConfirm={() => {
        if (!course) return;
        deleteCourse.mutate(course.id, {
          onSuccess: () => {
            toast.success('Course deleted', course.title);
            close();
          },
        });
      }}
      title="Delete this course?"
      description={
        <>
          <strong>{course?.title}</strong> will be removed permanently. This only works for courses
          that never had a booking.
        </>
      }
      confirmLabel="Delete course"
      tone="danger"
      isLoading={deleteCourse.isPending}
    >
      {deleteCourse.isError ? (
        <Alert
          tone={hasBookingsConflict ? 'warning' : 'danger'}
          title="This course cannot be deleted"
        >
          {hasBookingsConflict
            ? `${errorMessage(deleteCourse.error)} Unpublish it instead to hide it from the catalogue while keeping its booking history.`
            : errorMessage(deleteCourse.error)}
        </Alert>
      ) : null}
    </ConfirmDialog>
  );
}
