import {
  adminPaymentsQuerySchema,
  PAYMENT_STATUSES,
  type AdminPaymentDto,
  type PaymentStatus,
  type ReconciliationSummary,
} from '@app/shared';
import { RefreshCcw } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { FormField } from '@/components/ui/FormField';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { useToast } from '@/components/ui/Toast';
import {
  PAYMENT_STATUS_META,
  PaymentStatusBadge,
} from '@/features/payments/components/PaymentStatusBadge';
import { errorMessage } from '@/lib/apiError';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { useAdminPayments, useReconcile } from './hooks';

const STATUS_OPTIONS = PAYMENT_STATUSES.map((status) => ({
  value: status,
  label: PAYMENT_STATUS_META[status].label,
}));

const VERIFIED_VIA_LABEL: Record<NonNullable<AdminPaymentDto['verifiedVia']>, string> = {
  checkout: 'Checkout verify',
  webhook: 'Webhook',
  reconciliation: 'Reconciliation',
};

const isPaymentStatus = (value: string): value is PaymentStatus =>
  (PAYMENT_STATUSES as readonly string[]).includes(value);

const Mono = ({ value }: { value: string | null }) =>
  value ? (
    <code className="font-mono text-xs break-all">{value}</code>
  ) : (
    <span className="text-slate-400">—</span>
  );

const COLUMNS: DataTableColumn<AdminPaymentDto>[] = [
  {
    id: 'date',
    header: 'Date',
    className: 'whitespace-nowrap',
    cell: (payment) => formatDateTime(payment.createdAt),
  },
  {
    id: 'user',
    header: 'User',
    cell: (payment) => (
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{payment.user.name}</p>
        <p className="truncate text-xs text-slate-500">{payment.course.title}</p>
      </div>
    ),
  },
  { id: 'order', header: 'Order id', cell: (payment) => <Mono value={payment.razorpayOrderId} /> },
  {
    id: 'payment',
    header: 'Payment id',
    cell: (payment) => <Mono value={payment.razorpayPaymentId} />,
  },
  {
    id: 'amount',
    header: 'Amount',
    align: 'right',
    cell: (payment) => formatMoney(payment.amount, payment.currency),
  },
  {
    id: 'status',
    header: 'Status',
    cell: (payment) => (
      <div className="space-y-1">
        <PaymentStatusBadge status={payment.status} />
        {payment.errorDescription ? (
          <p className="text-xs text-slate-500">{payment.errorDescription}</p>
        ) : null}
      </div>
    ),
  },
  {
    id: 'via',
    header: 'Confirmed via',
    cell: (payment) => (payment.verifiedVia ? VERIFIED_VIA_LABEL[payment.verifiedVia] : '—'),
  },
];

export function AdminPaymentsPage() {
  const [query, setQuery] = useQueryParams(adminPaymentsQuerySchema);
  const payments = useAdminPayments(query);
  const reconcile = useReconcile();
  const toast = useToast();

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every Razorpay payment attempt and how it was confirmed."
        actions={
          <Button
            onClick={() => {
              reconcile.mutate(undefined, {
                onError: (error) => {
                  toast.error('Reconciliation failed', errorMessage(error));
                },
              });
            }}
            isLoading={reconcile.isPending}
            leftIcon={<RefreshCcw className="size-4" aria-hidden="true" />}
          >
            {reconcile.isPending ? 'Reconciling…' : 'Run reconciliation'}
          </Button>
        }
      />
      <div className="space-y-4">
        {reconcile.data ? <ReconciliationResult summary={reconcile.data} /> : null}

        <div
          role="search"
          className="grid gap-3 rounded-card border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-3"
        >
          <FormField label="Status">
            <Select
              placeholder="All statuses"
              options={STATUS_OPTIONS}
              value={query.status ?? ''}
              onChange={(event) => {
                const { value } = event.target;
                setQuery({ status: isPaymentStatus(value) ? value : undefined });
              }}
            />
          </FormField>
          <FormField label="Order id">
            <SearchInput
              placeholder="order_…"
              value={query.orderId ?? ''}
              onDebouncedChange={(orderId) => {
                setQuery({ orderId });
              }}
            />
          </FormField>
          <FormField label="Booking id">
            <SearchInput
              placeholder="24-character id"
              value={query.bookingId ?? ''}
              onDebouncedChange={(bookingId) => {
                setQuery({ bookingId });
              }}
            />
          </FormField>
        </div>

        <QueryBoundary
          query={payments}
          loading={<TableSkeleton />}
          errorTitle="Could not load payments"
          isEmpty={(data) => data.items.length === 0}
          empty={<EmptyState title="No payments found" description="Try different filters." />}
        >
          {(data) => (
            <div className="space-y-6">
              <DataTable
                caption="Payments"
                columns={COLUMNS}
                rows={data.items}
                getRowId={(payment) => payment.id}
                isFetching={payments.isPlaceholderData}
              />
              <Pagination
                page={data.page}
                limit={data.limit}
                total={data.total}
                disabled={payments.isPlaceholderData}
                onPageChange={(page) => {
                  setQuery({ page });
                }}
              />
            </div>
          )}
        </QueryBoundary>
      </div>
    </>
  );
}

function ReconciliationResult({ summary }: { summary: ReconciliationSummary }) {
  const items: { label: string; value: number }[] = [
    { label: 'Checked', value: summary.checked },
    { label: 'Confirmed', value: summary.confirmed },
    { label: 'Refunded', value: summary.refunded },
    { label: 'Failed', value: summary.failed },
    { label: 'Errors', value: summary.errors },
  ];
  return (
    <Alert tone={summary.errors > 0 ? 'warning' : 'success'} title="Reconciliation finished">
      <p>Pending bookings with a Razorpay order were checked against Razorpay.</p>
      <dl className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
        {items.map((item) => (
          <div key={item.label} className="rounded-control bg-white/70 px-3 py-2">
            <dt className="text-xs">{item.label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
    </Alert>
  );
}
