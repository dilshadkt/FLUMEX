import type { Currency } from '../constants/limits';
import type { PaymentStatus, PaymentVerifiedVia } from '../constants/paymentStatus';
import type { IsoDateString } from './api';
import type { BookingDto } from './booking';
import type { CourseSummaryDto } from './course';
import type { UserSummaryDto } from './user';

/** One Razorpay payment attempt. Holds no card, VPA or raw gateway data. */
export interface PaymentDto {
  id: string;
  bookingId: string;
  course: Pick<CourseSummaryDto, 'id' | 'title' | 'slug'>;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  /** Integer paise. */
  amount: number;
  currency: Currency;
  status: PaymentStatus;
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  verifiedVia: PaymentVerifiedVia | null;
  refundId: string | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface AdminPaymentDto extends PaymentDto {
  user: UserSummaryDto;
}

/** `POST /payments/orders`. `keyId` is the public Razorpay key id; the secret never leaves the server. */
export interface CreateOrderResponse {
  orderId: string;
  amount: number;
  currency: Currency;
  keyId: string;
  booking: BookingDto;
  prefill: { name: string; email: string };
}

/** `POST /admin/reconcile`. */
export interface ReconciliationSummary {
  checked: number;
  confirmed: number;
  refunded: number;
  failed: number;
  errors: number;
}
