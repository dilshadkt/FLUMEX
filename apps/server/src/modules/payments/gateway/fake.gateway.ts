import {
  GATEWAY_PAYMENT_STATUS,
  GATEWAY_REFUND_STATUS,
  GatewayError,
  type CreateOrderInput,
  type GatewayOrder,
  type GatewayPayment,
  type GatewayPaymentStatus,
  type GatewayRefund,
  type GatewayRefundStatus,
  type PaymentGateway,
} from './PaymentGateway';

interface StoredOrder extends GatewayOrder {
  receipt: string;
}

export interface SimulatedPaymentInput {
  orderId: string;
  status?: GatewayPaymentStatus;
  /** Defaults to the order's amount; pass another value to simulate a mismatch. */
  amount?: number;
  currency?: string;
  method?: string;
}

/**
 * In-memory gateway for tests and scripts. `simulatePayment` plays the customer paying at
 * Checkout; the `fail*` switches make the next call of that kind throw, to test retries.
 */
export class FakeGateway implements PaymentGateway {
  readonly orders = new Map<string, StoredOrder>();
  readonly payments = new Map<string, GatewayPayment>();
  readonly refunds: GatewayRefund[] = [];
  /** How many times each call ran, for "was the gateway asked?" assertions. */
  readonly calls = {
    createOrder: 0,
    fetchPayment: 0,
    fetchOrderPayments: 0,
    capturePayment: 0,
    refundPayment: 0,
  };
  /** Status new refunds start in. `processed` mirrors an instant refund. */
  refundStatus: GatewayRefundStatus = GATEWAY_REFUND_STATUS.PROCESSED;
  private failNext = new Set<keyof FakeGateway['calls']>();
  private sequence = 0;

  /** Makes the next call of this kind reject once, as a network or provider error would. */
  failNextCall(call: keyof FakeGateway['calls']): void {
    this.failNext.add(call);
  }

  /** Counts the call, then resolves with `produce()`; errors become rejections, like a real client. */
  private respond<T>(call: keyof FakeGateway['calls'], produce: () => T): Promise<T> {
    this.calls[call] += 1;
    try {
      if (this.failNext.delete(call)) throw new GatewayError(`Fake gateway: ${call} failed`, 502);
      return Promise.resolve(produce());
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    // Letters and digits only, like real ids, so the shared id schemas accept them.
    return `${prefix}_Fake${this.sequence.toString().padStart(6, '0')}`;
  }

  createOrder(input: CreateOrderInput): Promise<GatewayOrder> {
    return this.respond('createOrder', () => {
      const order: StoredOrder = {
        id: this.nextId('order'),
        amount: input.amount,
        currency: input.currency,
        receipt: input.receipt,
      };
      this.orders.set(order.id, order);
      return { id: order.id, amount: order.amount, currency: order.currency };
    });
  }

  /** The customer pays (or fails to pay) the order. Returns the resulting payment. */
  simulatePayment(input: SimulatedPaymentInput): GatewayPayment {
    const order = this.orders.get(input.orderId);
    if (!order) throw new Error(`Unknown fake order ${input.orderId}`);
    const status = input.status ?? GATEWAY_PAYMENT_STATUS.CAPTURED;
    const failed = status === GATEWAY_PAYMENT_STATUS.FAILED;
    const payment: GatewayPayment = {
      id: this.nextId('pay'),
      orderId: order.id,
      amount: input.amount ?? order.amount,
      currency: input.currency ?? order.currency,
      status,
      method: input.method ?? 'card',
      errorCode: failed ? 'BAD_REQUEST_ERROR' : null,
      errorDescription: failed ? 'Payment failed' : null,
    };
    this.payments.set(payment.id, payment);
    return payment;
  }

  private requirePayment(paymentId: string): GatewayPayment {
    const payment = this.payments.get(paymentId);
    if (!payment) throw new GatewayError('The id provided does not exist', 400);
    return payment;
  }

  fetchPayment(paymentId: string): Promise<GatewayPayment> {
    return this.respond('fetchPayment', () => ({ ...this.requirePayment(paymentId) }));
  }

  fetchOrderPayments(orderId: string): Promise<GatewayPayment[]> {
    return this.respond('fetchOrderPayments', () =>
      [...this.payments.values()]
        .filter((payment) => payment.orderId === orderId)
        .map((payment) => ({ ...payment })),
    );
  }

  capturePayment(paymentId: string, amount: number, currency: string): Promise<GatewayPayment> {
    return this.respond('capturePayment', () => {
      const payment = this.requirePayment(paymentId);
      if (payment.status !== GATEWAY_PAYMENT_STATUS.AUTHORIZED) {
        throw new GatewayError('This payment has already been captured', 400);
      }
      if (payment.amount !== amount || payment.currency !== currency) {
        throw new GatewayError('Capture amount must equal the payment amount', 400);
      }
      payment.status = GATEWAY_PAYMENT_STATUS.CAPTURED;
      return { ...payment };
    });
  }

  refundPayment(paymentId: string, amount?: number): Promise<GatewayRefund> {
    return this.respond('refundPayment', () => {
      const payment = this.requirePayment(paymentId);
      const refund: GatewayRefund = {
        id: this.nextId('rfnd'),
        paymentId,
        amount: amount ?? payment.amount,
        status: this.refundStatus,
      };
      this.refunds.push(refund);
      return refund;
    });
  }
}
