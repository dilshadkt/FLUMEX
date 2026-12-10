import { ERROR_CODE } from '@app/shared';
import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { sendData } from '../../utils/response';
import type { WebhookService } from './webhook.service';

const SIGNATURE_HEADER = 'x-razorpay-signature';
const EVENT_ID_HEADER = 'x-razorpay-event-id';

export function createWebhookController(deps: { webhookService: WebhookService }) {
  const { webhookService } = deps;

  return {
    razorpay: async (req: Request, res: Response) => {
      // `express.raw` leaves a Buffer; anything else means the content type was not JSON.
      const rawBody: unknown = req.body;
      if (!Buffer.isBuffer(rawBody)) {
        throw new AppError(ERROR_CODE.VALIDATION_ERROR, 'Expected a JSON body');
      }
      const result = await webhookService.receive({
        rawBody,
        signature: req.get(SIGNATURE_HEADER),
        eventId: req.get(EVENT_ID_HEADER),
      });
      sendData(res, { received: true, duplicate: result.duplicate });
    },
  };
}

export type WebhookController = ReturnType<typeof createWebhookController>;
