import { ROLE } from '@app/shared';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { createServices, type AppDeps, type Services } from './container';
import { createAuthenticate } from './middleware/authenticate';
import { authorize } from './middleware/authorize';
import { createErrorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { createAuthRateLimiters } from './middleware/rateLimiters';
import { requestId } from './middleware/requestId';
import { createAuthController } from './modules/auth/auth.controller';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createAdminBookingRouter } from './modules/bookings/admin-booking.routes';
import { createBookingController } from './modules/bookings/booking.controller';
import { createBookingRouter } from './modules/bookings/booking.routes';
import { createAdminCourseRouter } from './modules/courses/admin-course.routes';
import { createCourseController } from './modules/courses/course.controller';
import { createCourseRouter } from './modules/courses/course.routes';
import { createAdminPaymentRouter } from './modules/payments/admin-payment.routes';
import { createPaymentController } from './modules/payments/payment.controller';
import { createPaymentRouter } from './modules/payments/payment.routes';
import { createAdminReconciliationRouter } from './modules/reconciliation/admin-reconciliation.routes';
import { createReconciliationController } from './modules/reconciliation/reconciliation.controller';
import { createWebhookController } from './modules/webhooks/webhook.controller';
import { createWebhookRouter } from './modules/webhooks/webhook.routes';
import { sendData } from './utils/response';

const JSON_BODY_LIMIT = '100kb';
export const API_BASE_PATH = '/api';

/**
 * Builds the Express app without listening, so tests can drive it with Supertest. Returns
 * the services too: the server starts its background jobs from the same instances.
 */
export function createApp(deps: AppDeps): { app: Express; services: Services } {
  const { config, logger } = deps;
  const services = createServices(deps);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.id,
      // Health checks would drown the useful lines.
      autoLogging: { ignore: (req) => req.url === `${API_BASE_PATH}/health` },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  // Before express.json(): the webhook signature is computed over the raw, unparsed bytes.
  app.use(`${API_BASE_PATH}/webhooks`, createWebhookRouter(createWebhookController(services)));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  const authenticate = createAuthenticate(services);
  const authController = createAuthController({ config, ...services });
  const courseController = createCourseController(services);
  const bookingController = createBookingController(services);
  const paymentController = createPaymentController(services);

  const admin = Router();
  admin.use(authenticate, authorize(ROLE.ADMIN));
  admin.use('/courses', createAdminCourseRouter(courseController));
  admin.use('/bookings', createAdminBookingRouter(bookingController));
  admin.use('/payments', createAdminPaymentRouter(paymentController));
  admin.use(
    '/reconcile',
    createAdminReconciliationRouter(createReconciliationController(services)),
  );

  const api = Router();
  api.get('/health', (_req, res) => {
    sendData(res, { status: 'ok' });
  });
  api.use(
    '/auth',
    createAuthRouter({
      controller: authController,
      authenticate,
      rateLimiters: createAuthRateLimiters(),
    }),
  );
  api.use('/courses', createCourseRouter(courseController, authenticate));
  api.use('/bookings', authenticate, createBookingRouter(bookingController));
  api.use('/payments', authenticate, createPaymentRouter(paymentController));
  api.use('/admin', admin);

  app.use(API_BASE_PATH, api);
  app.use(notFound);
  app.use(createErrorHandler({ logger, isProduction: config.isProduction }));

  return { app, services };
}
