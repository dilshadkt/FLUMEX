import { myPaymentsQuerySchema, type PaymentDto } from '@app/shared';
import { Receipt } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/feedback/PageHeader';
import { QueryBoundary } from '@/components/feedback/QueryBoundary';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useQueryParams } from '@/lib/hooks/useQueryParams';
import { PaymentStatusBadge } from '../components/PaymentStatusBadge';
import { useMyPayments } from '../hooks';

const COLUMNS: DataTableColumn<PaymentDto>[] = [
  { id: 'date', header: 'Date', cell: (payment) => formatDateTime(payment.createdAt) },
  {
    id: 'course',
    header: 'Course',
    cell: (payment) => (
      <Link
        to={`/courses/${payment.course.slug}`}
        className="font-medium text-slate-900 hover:underline"
      >
        {payment.course.title}
      </Link>
    ),
  },
  {
    id: 'order',
    header: 'Order id',
    cell: (payment) => <code className="font-mono text-xs">{payment.razorpayOrderId}</code>,
  },
  {
    id: 'payment',
    header: 'Payment id',
    cell: (payment) =>
      payment.razorpayPaymentId ? (
        <code className="font-mono text-xs">{payment.razorpayPaymentId}</code>
      ) : (
        <span className="text-slate-400">—</span>
      ),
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
];

export function PaymentHistoryPage() {
  const [query, setQuery] = useQueryParams(myPaymentsQuerySchema);
  const payments = useMyPayments(query);

  return (
    <>
      <PageHeader title="Payment history" description="Every payment attempt on your bookings." />
      <QueryBoundary
        query={payments}
        loading={<TableSkeleton />}
        errorTitle="Could not load your payments"
        isEmpty={(data) => data.items.length === 0}
        empty={
          <EmptyState
            icon={Receipt}
            title="No payments yet"
            description="Payments appear here once you pay for a booking."
            action={<ButtonLink to="/courses">Browse courses</ButtonLink>}
          />
        }
      >
        {(data) => (
          <div className="space-y-6">
            <DataTable
              caption="Your payments"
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
    </>
  );
}
