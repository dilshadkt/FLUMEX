import { loginSchema, registerSchema } from '@app/shared';
import { Router, type RequestHandler } from 'express';
import type { AuthRateLimiters } from '../../middleware/rateLimiters';
import { validate } from '../../middleware/validate';
import type { AuthController } from './auth.controller';

export function createAuthRouter(deps: {
  controller: AuthController;
  authenticate: RequestHandler;
  rateLimiters: AuthRateLimiters;
}): Router {
  const { controller, authenticate, rateLimiters } = deps;
  const router = Router();
  router.post(
    '/register',
    rateLimiters.register,
    validate({ body: registerSchema }),
    controller.register,
  );
  router.post('/login', rateLimiters.login, validate({ body: loginSchema }), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', authenticate, controller.me);
  return router;
}
