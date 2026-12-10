import express, { Router } from 'express';
import type { WebhookController } from './webhook.controller';

const WEBHOOK_BODY_LIMIT = '100kb';

/**
 * Must be mounted before `express.json()`. Razorpay signs the exact bytes it sent, and parsing
 * then re-serialising the JSON would change them, so this route keeps the body raw.
 */
export function createWebhookRouter(controller: WebhookController): Router {
  const router = Router();
  router.post(
    '/razorpay',
    express.raw({ type: 'application/json', limit: WEBHOOK_BODY_LIMIT }),
    controller.razorpay,
  );
  return router;
}
