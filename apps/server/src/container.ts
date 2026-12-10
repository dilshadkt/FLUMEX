import type { AppConfig } from './config/env';
import type { Logger } from './config/logger';
import { createAuthService } from './modules/auth/auth.service';
import { createTokenService } from './modules/auth/token.service';
import { createBookingService } from './modules/bookings/booking.service';
import { createCourseService } from './modules/courses/course.service';
import type { PaymentGateway } from './modules/payments/gateway/PaymentGateway';
import { createPaymentService } from './modules/payments/payment.service';
import { createPaymentSettlementService } from './modules/payments/paymentSettlement.service';
import { createReconciliationService } from './modules/reconciliation/reconciliation.service';
import { createUserService } from './modules/users/user.service';
import { createWebhookService } from './modules/webhooks/webhook.service';
import type { Clock } from './utils/clock';

/** External dependencies, injected so tests can swap them (fixed clock, silent logger). */
export interface AppDeps {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  gateway: PaymentGateway;
}

/** Builds every service once. Services are stateless apart from what they are given here. */
export function createServices(deps: AppDeps) {
  const tokenService = createTokenService(deps);
  const userService = createUserService();
  const settlement = createPaymentSettlementService(deps);
  const bookingService = createBookingService({ ...deps, userService, settlement });
  return {
    tokenService,
    userService,
    authService: createAuthService({ ...deps, tokenService }),
    courseService: createCourseService(deps),
    bookingService,
    settlement,
    paymentService: createPaymentService({ ...deps, bookingService, settlement }),
    webhookService: createWebhookService({ ...deps, settlement }),
    reconciliationService: createReconciliationService({ ...deps, settlement }),
  };
}

export type Services = ReturnType<typeof createServices>;
