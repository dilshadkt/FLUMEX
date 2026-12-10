import Razorpay from 'razorpay';
import { z } from 'zod';
import {
  GATEWAY_PAYMENT_STATUS,
  GATEWAY_REFUND_STATUS,
  GatewayError,
  type GatewayOrder,
  type GatewayPayment,
  type GatewayRefund,
  type PaymentGateway,
} from './PaymentGateway';

const orderResponse = z.object({
  id: z.string(),
  amount: z.number().int(),
  currency: z.string(),
});

const paymentResponse = z.object({
  id: z.string(),
  order_id: z.string().nullish(),
  amount: z.number().int(),
  currency: z.string(),
  status: z.enum(Object.values(GATEWAY_PAYMENT_STATUS)),
  method: z.string().nullish(),
  error_code: z.string().nullish(),
  error_description: z.string().nullish(),
});

const orderPaymentsResponse = z.object({ items: z.array(paymentResponse) });

const refundResponse = z.object({
  id: z.string(),
  payment_id: z.string(),
  amount: z.number().int(),
  status: z.enum(Object.values(GATEWAY_REFUND_STATUS)),
});

/** The SDK rejects with `{ statusCode, error: { code, description } }`, not with an Error. */
function toGatewayError(error: unknown, action: string): GatewayError {
  if (error instanceof GatewayError) return error;
  if (typeof error === 'object' && error !== null) {
    const { statusCode, error: detail } = error as {
      statusCode?: unknown;
      error?: { description?: unknown };
    };
    const description = typeof detail?.description === 'string' ? detail.description : null;
    return new GatewayError(
      `Razorpay could not ${action}${description ? `: ${description}` : ''}`,
      typeof statusCode === 'number' ? statusCode : null,
      { cause: error },
    );
  }
  return new GatewayError(`Razorpay could not ${action}`, null, { cause: error });
}

function parseResponse<T>(schema: z.ZodType<T>, value: unknown, action: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new GatewayError(`Razorpay returned an unexpected response to ${action}`, null, {
      cause: result.error,
    });
  }
  return result.data;
}

function toPayment(raw: z.output<typeof paymentResponse>): GatewayPayment {
  return {
    id: raw.id,
    orderId: raw.order_id ?? null,
    amount: raw.amount,
    currency: raw.currency,
    status: raw.status,
    method: raw.method ?? null,
    errorCode: raw.error_code ?? null,
    errorDescription: raw.error_description ?? null,
  };
}

/** Wraps the official SDK. Every response is parsed down to the small types in PaymentGateway. */
export function createRazorpayGateway(credentials: {
  keyId: string;
  keySecret: string;
}): PaymentGateway {
  const client = new Razorpay({ key_id: credentials.keyId, key_secret: credentials.keySecret });

  /** Runs one SDK call, mapping its failures to GatewayError. */
  async function call<T>(action: string, request: () => Promise<unknown>, schema: z.ZodType<T>) {
    try {
      return parseResponse(schema, await request(), action);
    } catch (error) {
      throw toGatewayError(error, action);
    }
  }

  return {
    async createOrder(input): Promise<GatewayOrder> {
      return call('create the order', () => client.orders.create(input), orderResponse);
    },

    async fetchPayment(paymentId): Promise<GatewayPayment> {
      const raw = await call(
        'fetch the payment',
        () => client.payments.fetch(paymentId),
        paymentResponse,
      );
      return toPayment(raw);
    },

    async fetchOrderPayments(orderId): Promise<GatewayPayment[]> {
      const raw = await call(
        "fetch the order's payments",
        () => client.orders.fetchPayments(orderId),
        orderPaymentsResponse,
      );
      return raw.items.map(toPayment);
    },

    async capturePayment(paymentId, amount, currency): Promise<GatewayPayment> {
      const raw = await call(
        'capture the payment',
        () => client.payments.capture(paymentId, amount, currency),
        paymentResponse,
      );
      return toPayment(raw);
    },

    async refundPayment(paymentId, amount): Promise<GatewayRefund> {
      const raw = await call(
        'refund the payment',
        () => client.payments.refund(paymentId, amount === undefined ? {} : { amount }),
        refundResponse,
      );
      return {
        id: raw.id,
        paymentId: raw.payment_id,
        amount: raw.amount,
        status: raw.status,
      };
    },
  };
}
