import { CheckCircle2, Hourglass, XCircle } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { formatMoney } from '@/lib/format';
import {
  createMockPaymentId,
  signMockPayment,
  SLOW_PAYMENT_MARKER,
} from '@/mocks/razorpaySimulator';
import { CURRENCY } from '@app/shared';
import type { CheckoutGateway, CheckoutParams, CheckoutResult } from './CheckoutGateway';

type MockOutcome = 'success' | 'slow' | 'failure' | 'dismiss';

async function toResult(params: CheckoutParams, outcome: MockOutcome): Promise<CheckoutResult> {
  switch (outcome) {
    case 'dismiss':
      return { kind: 'dismissed' };
    case 'failure':
      return {
        kind: 'failed',
        code: 'BAD_REQUEST_ERROR',
        description: 'Your card was declined (simulated).',
        razorpay_payment_id: createMockPaymentId(),
      };
    case 'success':
    case 'slow': {
      const paymentId = createMockPaymentId(outcome === 'slow' ? SLOW_PAYMENT_MARKER : '');
      return {
        kind: 'success',
        razorpay_order_id: params.orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: await signMockPayment(params.orderId, paymentId),
      };
    }
  }
}

function MockCheckoutDialog({
  params,
  onPick,
}: {
  params: CheckoutParams;
  onPick: (outcome: MockOutcome) => void;
}) {
  return (
    <Dialog
      open
      onClose={() => {
        onPick('dismiss');
      }}
      title="Simulated Razorpay Checkout"
      description={
        <>
          Mock mode: choose what the payment provider reports for{' '}
          <strong>{formatMoney(params.amount, CURRENCY.INR)}</strong>.
        </>
      }
      size="sm"
    >
      <div className="space-y-2">
        <p className="text-xs text-slate-500">
          Order <code className="font-mono">{params.orderId}</code> · {params.prefill.email}
        </p>
        <Button
          fullWidth
          onClick={() => {
            onPick('success');
          }}
          leftIcon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        >
          Simulate success
        </Button>
        <Button
          fullWidth
          variant="secondary"
          onClick={() => {
            onPick('slow');
          }}
          leftIcon={<Hourglass className="size-4" aria-hidden="true" />}
        >
          Simulate success, confirmed later by webhook
        </Button>
        <Button
          fullWidth
          variant="danger"
          onClick={() => {
            onPick('failure');
          }}
          leftIcon={<XCircle className="size-4" aria-hidden="true" />}
        >
          Simulate failure
        </Button>
        <Button
          fullWidth
          variant="ghost"
          onClick={() => {
            onPick('dismiss');
          }}
        >
          Close without paying
        </Button>
      </div>
    </Dialog>
  );
}

/**
 * Stands in for Razorpay in mock mode. Like the real Checkout it renders its own modal outside
 * the app tree and resolves with the same result shapes, including a valid HMAC signature.
 */
export const mockCheckoutGateway: CheckoutGateway = {
  open(params) {
    return new Promise<CheckoutResult>((resolve, reject) => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const root = createRoot(container);
      let picked = false;

      const handlePick = (outcome: MockOutcome) => {
        if (picked) return;
        picked = true;
        toResult(params, outcome)
          .then(resolve, reject)
          .finally(() => {
            root.unmount();
            container.remove();
          });
      };

      root.render(<MockCheckoutDialog params={params} onPick={handlePick} />);
    });
  },
};
