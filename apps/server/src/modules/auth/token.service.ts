import { ERROR_CODE, ROLES, type Role } from '@app/shared';
import jwt from 'jsonwebtoken';
import type { AppConfig } from '../../config/env';
import { AppError } from '../../utils/AppError';
import type { Clock } from '../../utils/clock';
import { generateRandomToken, sha256Hex } from '../../utils/crypto';

const JWT_ALGORITHM = 'HS256';

export interface AccessTokenClaims {
  userId: string;
  role: Role;
}

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/** Signs and checks access tokens, and creates refresh tokens with their stored hash. */
export function createTokenService(deps: { config: AppConfig; clock: Clock }) {
  const { jwtAccessSecret, accessTokenTtlSeconds } = deps.config.auth;
  const nowSeconds = () => Math.floor(deps.clock().getTime() / 1000);

  return {
    signAccessToken(claims: AccessTokenClaims): string {
      // `iat` from the injected clock, so expiry follows the same clock as verification.
      const payload: jwt.JwtPayload = { sub: claims.userId, role: claims.role, iat: nowSeconds() };
      return jwt.sign(payload, jwtAccessSecret, {
        algorithm: JWT_ALGORITHM,
        expiresIn: accessTokenTtlSeconds,
      });
    },

    /** Expired → TOKEN_EXPIRED (the client refreshes); anything else wrong → UNAUTHORIZED. */
    verifyAccessToken(token: string): AccessTokenClaims {
      let payload: string | jwt.JwtPayload;
      try {
        payload = jwt.verify(token, jwtAccessSecret, {
          algorithms: [JWT_ALGORITHM],
          clockTimestamp: nowSeconds(),
        });
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          throw new AppError(ERROR_CODE.TOKEN_EXPIRED, 'Your session has expired');
        }
        throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
      }
      const role: unknown = typeof payload === 'string' ? undefined : payload.role;
      if (typeof payload === 'string' || typeof payload.sub !== 'string' || !isRole(role)) {
        throw new AppError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
      }
      return { userId: payload.sub, role };
    },

    createRefreshToken(): { token: string; tokenHash: string } {
      const token = generateRandomToken();
      return { token, tokenHash: sha256Hex(token) };
    },

    hashRefreshToken(token: string): string {
      return sha256Hex(token);
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;
