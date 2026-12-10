import { ERROR_CODE } from '@app/shared';
import type { RequestHandler } from 'express';
import type { TokenService } from '../modules/auth/token.service';
import type { UserService } from '../modules/users/user.service';
import { AppError } from '../utils/AppError';

const BEARER_PREFIX = 'Bearer ';

/**
 * Checks the access token and loads the user, so a deleted user or a changed role takes
 * effect at once rather than when the token expires.
 */
export function createAuthenticate(deps: {
  tokenService: TokenService;
  userService: UserService;
}): RequestHandler {
  return async (req, _res, next) => {
    const header = req.get('authorization');
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
    }
    const { userId } = deps.tokenService.verifyAccessToken(header.slice(BEARER_PREFIX.length));
    const user = await deps.userService.findById(userId);
    if (!user) throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
    req.auth = { id: user.id, role: user.role, name: user.name, email: user.email };
    next();
  };
}
