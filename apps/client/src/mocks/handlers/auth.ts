import { ERROR_CODE, loginSchema, registerSchema, ROLE, type AuthResponse } from '@app/shared';
import { MOCK_CONFIG } from '../config';
import { db, type MockUser } from '../db';
import { toUserDto } from '../dto';
import {
  MockApiError,
  issueAccessToken,
  ok,
  parseInput,
  readJson,
  requireUser,
  route,
} from '../http';
import { objectId, randomToken } from '../ids';

const INVALID_CREDENTIALS = 'Invalid email or password';

/** Creates a session and "sets the cookie". The access token is returned in the body. */
function startSession(user: MockUser): AuthResponse {
  const token = randomToken();
  db.sessions.push({
    token,
    userId: user.id,
    expiresAt: new Date(Date.now() + MOCK_CONFIG.REFRESH_TOKEN_TTL_MS).toISOString(),
    revokedAt: null,
    replacedBy: null,
  });
  db.cookieJar.refreshToken = token;
  return { user: toUserDto(user), accessToken: issueAccessToken(user) };
}

export const authHandlers = [
  route('post', '/auth/register', async ({ request }) => {
    const input = parseInput(registerSchema, await readJson(request));
    if (db.users.some((user) => user.email === input.email)) {
      throw new MockApiError(ERROR_CODE.CONFLICT, 'An account with this email already exists', [
        { path: 'email', message: 'An account with this email already exists' },
      ]);
    }
    const user: MockUser = {
      id: objectId(),
      name: input.name,
      email: input.email,
      role: ROLE.USER, // Registration never creates admins.
      password: input.password,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    return ok(startSession(user), 201);
  }),

  route('post', '/auth/login', async ({ request }) => {
    const input = parseInput(loginSchema, await readJson(request));
    const user = db.users.find((candidate) => candidate.email === input.email);
    if (user?.password !== input.password) {
      throw new MockApiError(ERROR_CODE.UNAUTHORIZED, INVALID_CREDENTIALS);
    }
    return ok(startSession(user));
  }),

  route('post', '/auth/refresh', () => {
    const token = db.cookieJar.refreshToken;
    const session = db.sessions.find((candidate) => candidate.token === token);
    if (!session) throw new MockApiError(ERROR_CODE.UNAUTHORIZED, 'No active session');

    if (session.revokedAt) {
      // A revoked token came back: treat it as stolen and end every session of that user.
      const nowIso = new Date().toISOString();
      for (const other of db.sessions)
        if (other.userId === session.userId) other.revokedAt ??= nowIso;
      db.cookieJar.refreshToken = null;
      throw new MockApiError(ERROR_CODE.UNAUTHORIZED, 'Session revoked, please log in again');
    }
    const user = db.users.find((candidate) => candidate.id === session.userId);
    if (!user || Date.parse(session.expiresAt) <= Date.now()) {
      db.cookieJar.refreshToken = null;
      throw new MockApiError(ERROR_CODE.UNAUTHORIZED, 'Session expired, please log in again');
    }

    const next = startSession(user);
    session.revokedAt = new Date().toISOString();
    session.replacedBy = db.cookieJar.refreshToken;
    return ok(next);
  }),

  route('post', '/auth/logout', () => {
    const session = db.sessions.find((candidate) => candidate.token === db.cookieJar.refreshToken);
    if (session) session.revokedAt ??= new Date().toISOString();
    db.cookieJar.refreshToken = null;
    return ok(null);
  }),

  route('get', '/auth/me', ({ request }) => ok(toUserDto(requireUser(request)))),
];
