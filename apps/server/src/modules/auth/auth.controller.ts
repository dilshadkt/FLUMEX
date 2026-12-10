import { ERROR_CODE, loginSchema, registerSchema, type AuthResponse } from '@app/shared';
import type { CookieOptions, Request, Response } from 'express';
import type { AppConfig } from '../../config/env';
import { requireAuth } from '../../middleware/authorize';
import { readValidated } from '../../middleware/validate';
import { AppError } from '../../utils/AppError';
import { HTTP_STATUS, sendData } from '../../utils/response';
import type { UserService } from '../users/user.service';
import type { AuthResult, AuthService, ClientInfo } from './auth.service';

export const REFRESH_COOKIE_NAME = 'flumex_rt';
/** The cookie is sent only to the auth endpoints that need it, never to the rest of the API. */
export const REFRESH_COOKIE_PATH = '/api/auth';
const DAY_MS = 86_400_000;

function clientInfo(req: Request): ClientInfo {
  return { userAgent: req.get('user-agent'), ip: req.ip };
}

function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = req.cookies[REFRESH_COOKIE_NAME];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function createAuthController(deps: {
  config: AppConfig;
  authService: AuthService;
  userService: UserService;
}) {
  const { config, authService, userService } = deps;

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: config.auth.cookieSecure,
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
  };

  function sendSession(res: Response, result: AuthResult, status: number = HTTP_STATUS.OK) {
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      ...cookieOptions,
      maxAge: config.auth.refreshTokenTtlDays * DAY_MS,
    });
    const body: AuthResponse = { user: result.user, accessToken: result.accessToken };
    sendData(res, body, status);
  }

  return {
    register: async (req: Request, res: Response) => {
      const input = readValidated(req, 'body', registerSchema);
      sendSession(res, await authService.register(input, clientInfo(req)), HTTP_STATUS.CREATED);
    },

    login: async (req: Request, res: Response) => {
      const input = readValidated(req, 'body', loginSchema);
      sendSession(res, await authService.login(input, clientInfo(req)));
    },

    refresh: async (req: Request, res: Response) => {
      try {
        sendSession(res, await authService.refresh(readRefreshCookie(req), clientInfo(req)));
      } catch (error) {
        // A refresh that fails leaves no stale cookie behind.
        res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions);
        throw error;
      }
    },

    logout: async (req: Request, res: Response) => {
      await authService.logout(readRefreshCookie(req));
      res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions);
      sendData(res, null);
    },

    me: async (req: Request, res: Response) => {
      const user = await userService.findById(requireAuth(req).id);
      if (!user) throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
      sendData(res, user);
    },
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
