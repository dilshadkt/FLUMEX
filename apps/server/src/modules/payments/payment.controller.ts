import {
  adminPaymentsQuerySchema,
  createOrderSchema,
  myPaymentsQuerySchema,
  paymentFailureSchema,
  verifyPaymentSchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import { requireAuth } from '../../middleware/authorize';
import { readValidated } from '../../middleware/validate';
import { sendData } from '../../utils/response';
import type { PaymentService } from './payment.service';

export function createPaymentController(deps: { paymentService: PaymentService }) {
  const { paymentService } = deps;

  return {
    createOrder: async (req: Request, res: Response) => {
      const { bookingId } = readValidated(req, 'body', createOrderSchema);
      sendData(res, await paymentService.createOrder(requireAuth(req), bookingId));
    },

    verify: async (req: Request, res: Response) => {
      const input = readValidated(req, 'body', verifyPaymentSchema);
      sendData(res, await paymentService.verify(requireAuth(req), input));
    },

    recordFailure: async (req: Request, res: Response) => {
      const input = readValidated(req, 'body', paymentFailureSchema);
      await paymentService.recordFailure(requireAuth(req), input);
      sendData(res, null);
    },

    listMine: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', myPaymentsQuerySchema);
      sendData(res, await paymentService.listMine(requireAuth(req).id, query));
    },

    listForAdmin: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', adminPaymentsQuerySchema);
      sendData(res, await paymentService.listForAdmin(query));
    },
  };
}

export type PaymentController = ReturnType<typeof createPaymentController>;
