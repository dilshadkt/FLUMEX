import {
  ERROR_CODE,
  ROLE,
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
} from '@app/shared';
import bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import type { AppConfig } from '../../config/env';
import type { Logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import { addDays, type Clock } from '../../utils/clock';
import { isDuplicateKeyError } from '../../utils/mongoErrors';
import { withTransaction } from '../../utils/withTransaction';
import { toUserDto } from '../users/user.mapper';
import { UserModel, type PublicUserLean } from '../users/user.model';
import { SessionModel } from './session.model';
import type { TokenService } from './token.service';

const INVALID_CREDENTIALS = 'Invalid email or password';
const EMAIL_TAKEN = 'An account with this email already exists';
const MAX_USER_AGENT_LENGTH = 512;

/** Where a session was started from, stored with it for the user's own audit. */
export interface ClientInfo {
  userAgent: string | undefined;
  ip: string | undefined;
}

/** What the controller needs: the API response plus the refresh token for the cookie. */
export interface AuthResult extends AuthResponse {
  refreshToken: string;
}

export function createAuthService(deps: {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  tokenService: TokenService;
}) {
  const { config, clock, logger, tokenService } = deps;

  // Compared against when the email is unknown, so a login takes as long either way.
  let dummyHash: Promise<string> | null = null;
  const getDummyHash = () =>
    (dummyHash ??= bcrypt.hash('timing-equaliser', config.auth.bcryptRounds));

  const unauthorized = (message: string) => new AppError(ERROR_CODE.UNAUTHORIZED, message);

  function sessionFields(user: Types.ObjectId, tokenHash: string, client: ClientInfo) {
    return {
      user,
      tokenHash,
      expiresAt: addDays(clock(), config.auth.refreshTokenTtlDays),
      userAgent: client.userAgent?.slice(0, MAX_USER_AGENT_LENGTH) ?? null,
      ip: client.ip ?? null,
    };
  }

  function authResult(user: PublicUserLean, refreshToken: string): AuthResult {
    const accessToken = tokenService.signAccessToken({
      userId: user._id.toString(),
      role: user.role,
    });
    return { user: toUserDto(user), accessToken, refreshToken };
  }

  async function startSession(user: PublicUserLean, client: ClientInfo): Promise<AuthResult> {
    const { token, tokenHash } = tokenService.createRefreshToken();
    await SessionModel.create(sessionFields(user._id, tokenHash, client));
    return authResult(user, token);
  }

  async function revokeAllSessions(userId: Types.ObjectId): Promise<void> {
    await SessionModel.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: clock() } },
    );
  }

  return {
    /** Always creates a `user`: admins come only from the seed script. */
    async register(input: RegisterInput, client: ClientInfo): Promise<AuthResult> {
      const passwordHash = await bcrypt.hash(input.password, config.auth.bcryptRounds);
      try {
        const created = await UserModel.create({
          name: input.name,
          email: input.email,
          passwordHash,
          role: ROLE.USER,
        });
        const user = await UserModel.findById(created._id).lean();
        if (!user) throw new Error('Registered user disappeared');
        return await startSession(user, client);
      } catch (error) {
        if (isDuplicateKeyError(error, 'email')) {
          throw new AppError(ERROR_CODE.CONFLICT, EMAIL_TAKEN, {
            details: [{ path: 'email', message: EMAIL_TAKEN }],
          });
        }
        throw error;
      }
    },

    async login(input: LoginInput, client: ClientInfo): Promise<AuthResult> {
      const user = await UserModel.findOne({ email: input.email }).select('+passwordHash').lean();
      const passwordMatches = await bcrypt.compare(
        input.password,
        user?.passwordHash ?? (await getDummyHash()),
      );
      if (!user || !passwordMatches) throw unauthorized(INVALID_CREDENTIALS);
      const { passwordHash: _passwordHash, ...safeUser } = user;
      return startSession(safeUser, client);
    },

    /**
     * Rotates the refresh token: the presented one is revoked and a new one issued. A token
     * that was already revoked is being replayed (stolen, or a stale copy), so every session
     * of that user is revoked and they must log in again.
     */
    async refresh(refreshToken: string | undefined, client: ClientInfo): Promise<AuthResult> {
      if (!refreshToken) throw unauthorized('No active session');
      const session = await SessionModel.findOne({
        tokenHash: tokenService.hashRefreshToken(refreshToken),
      }).lean();
      if (!session) throw unauthorized('No active session');

      const now = clock();
      if (session.revokedAt) {
        await revokeAllSessions(session.user);
        logger.warn(
          { userId: session.user.toString() },
          'Revoked refresh token reused; all sessions revoked',
        );
        throw unauthorized('Session revoked, please log in again');
      }
      if (session.expiresAt <= now) throw unauthorized('Session expired, please log in again');

      const user = await UserModel.findById(session.user).lean();
      if (!user) throw unauthorized('No active session');

      const next = tokenService.createRefreshToken();
      const nextSessionId = new Types.ObjectId();
      const rotated = await withTransaction(async (dbSession) => {
        // Conditional: of two requests racing with the same token, only one rotates it.
        const revoke = await SessionModel.updateOne(
          { _id: session._id, revokedAt: null },
          { $set: { revokedAt: now, replacedBy: nextSessionId } },
          { session: dbSession },
        );
        if (revoke.modifiedCount === 0) return false;
        await SessionModel.create(
          [{ _id: nextSessionId, ...sessionFields(user._id, next.tokenHash, client) }],
          { session: dbSession },
        );
        return true;
      });

      if (!rotated) {
        await revokeAllSessions(session.user);
        logger.warn(
          { userId: session.user.toString() },
          'Refresh token used twice; all sessions revoked',
        );
        throw unauthorized('Session revoked, please log in again');
      }
      return authResult(user, next.token);
    },

    async logout(refreshToken: string | undefined): Promise<void> {
      if (!refreshToken) return;
      await SessionModel.updateOne(
        { tokenHash: tokenService.hashRefreshToken(refreshToken), revokedAt: null },
        { $set: { revokedAt: clock() } },
      );
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
