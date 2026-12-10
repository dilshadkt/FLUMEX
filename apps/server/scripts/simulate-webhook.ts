/**
 * `npm run webhook:simulate -- --event payment.captured --order order_X --payment pay_Y`
 *
 * Signs a Razorpay-shaped payload with RAZORPAY_WEBHOOK_SECRET and posts it to the local API,
 * so webhook handling can be tried without a tunnel. Use ids from a real Razorpay test
 * payment: the server confirms payments by asking Razorpay, never by trusting this payload.
 * `--twice` sends the same event id two times to show that the duplicate is ignored.
 */
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { loadConfig } from '../src/config/env';
import { hmacSha256Hex } from '../src/utils/crypto';

const SIGNATURE_HEADER = 'x-razorpay-signature';
const EVENT_ID_HEADER = 'x-razorpay-event-id';
const PAYMENT_EVENTS = [
  'payment.captured',
  'payment.authorized',
  'payment.failed',
  'order.paid',
] as const;
const REFUND_EVENTS = ['refund.processed', 'refund.failed'] as const;
const USAGE = `Usage:
  npm run webhook:simulate -- --event <event> --order <order_id> --payment <payment_id> [options]
  npm run webhook:simulate -- --event refund.processed --payment <payment_id> [--refund <refund_id>]

Events: ${[...PAYMENT_EVENTS, ...REFUND_EVENTS].join(', ')}
Options:
  --event-id <id>   Use this event id (default: a new one)
  --twice           Send the same event id twice (shows idempotency)
  --url <url>       Target (default: http://localhost:<PORT>/api/webhooks/razorpay)`;

function fail(message: string): never {
  process.stderr.write(`${message}\n\n${USAGE}\n`);
  process.exit(1);
}

function buildPayload(
  event: string,
  ids: { order?: string; payment?: string; refund: string },
): unknown {
  if ((REFUND_EVENTS as readonly string[]).includes(event)) {
    if (!ids.payment) fail('--payment is required for refund events');
    return {
      entity: 'event',
      event,
      payload: {
        refund: {
          entity: {
            id: ids.refund,
            payment_id: ids.payment,
            status: event === 'refund.processed' ? 'processed' : 'failed',
          },
        },
      },
    };
  }
  if (!(PAYMENT_EVENTS as readonly string[]).includes(event)) fail(`Unknown event "${event}"`);
  if (!ids.order || !ids.payment) fail('--order and --payment are required for payment events');
  const failed = event === 'payment.failed';
  return {
    entity: 'event',
    event,
    payload: {
      payment: {
        entity: {
          id: ids.payment,
          order_id: ids.order,
          method: 'card',
          ...(failed
            ? { error_code: 'BAD_REQUEST_ERROR', error_description: 'Simulated payment failure' }
            : {}),
        },
      },
    },
  };
}

async function send(url: string, body: string, signature: string, eventId: string): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      [SIGNATURE_HEADER]: signature,
      [EVENT_ID_HEADER]: eventId,
    },
    body,
  });
  process.stdout.write(`${response.status} ${await response.text()}\n`);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      event: { type: 'string' },
      order: { type: 'string' },
      payment: { type: 'string' },
      refund: { type: 'string' },
      'event-id': { type: 'string' },
      url: { type: 'string' },
      twice: { type: 'boolean', default: false },
    },
  });
  if (!values.event) fail('--event is required');

  const config = loadConfig();
  const url = values.url ?? `http://localhost:${config.port}/api/webhooks/razorpay`;
  const eventId = values['event-id'] ?? `evt_sim_${randomUUID().replaceAll('-', '').slice(0, 14)}`;
  const body = JSON.stringify(
    buildPayload(values.event, {
      order: values.order,
      payment: values.payment,
      refund: values.refund ?? 'rfnd_simulated',
    }),
  );
  const signature = hmacSha256Hex(body, config.razorpay.webhookSecret);

  process.stdout.write(`POST ${url}\nevent ${values.event}, event id ${eventId}\n`);
  await send(url, body, signature, eventId);
  if (values.twice) await send(url, body, signature, eventId);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
