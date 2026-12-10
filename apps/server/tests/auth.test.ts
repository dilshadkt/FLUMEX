import { ERROR_CODE, ROLE } from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE_NAME } from '../src/modules/auth/auth.controller';
import { SessionModel } from '../src/modules/auth/session.model';
import { UserModel } from '../src/modules/users/user.model';
import { useTestDatabase } from './helpers/database';
import {
  TEST_PASSWORD,
  bearer,
  createHarness,
  envelopeData,
  errorCode,
  type Harness,
} from './helpers/harness';
import type { Response } from 'supertest';

useTestDatabase();

const NEW_USER = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'Analytical1' };

/** The refresh token the server put in the cookie, or undefined when it cleared it. */
function refreshCookieValue(response: Response): string | undefined {
  const cookies = response.headers['set-cookie'] as unknown as string[] | undefined;
  const entry = cookies?.find((cookie) => cookie.startsWith(`${REFRESH_COOKIE_NAME}=`));
  const value = entry?.split(';')[0]?.slice(REFRESH_COOKIE_NAME.length + 1);
  return value === '' ? undefined : value;
}

function withCookie(token: string | undefined): Record<string, string> {
  return { Cookie: `${REFRESH_COOKIE_NAME}=${token ?? ''}` };
}

describe('auth', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  describe('register and login', () => {
    it('registers a user, sets an httpOnly refresh cookie and returns an access token', async () => {
      const response = await h.request().post('/api/auth/register').send(NEW_USER);

      expect(response.status).toBe(201);
      const data = envelopeData<{ user: { email: string; role: string }; accessToken: string }>(
        response.body,
      );
      expect(data.user).toMatchObject({ email: NEW_USER.email, role: ROLE.USER });
      expect(data.accessToken).toEqual(expect.any(String));

      const cookie = (response.headers['set-cookie'] as unknown as string[])[0] ?? '';
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/api/auth');
    });

    it('always creates a plain user, even when the body asks for admin', async () => {
      const response = await h
        .request()
        .post('/api/auth/register')
        .send({ ...NEW_USER, role: ROLE.ADMIN });

      expect(response.status).toBe(201);
      expect(envelopeData<{ user: { role: string } }>(response.body).user.role).toBe(ROLE.USER);
      expect((await UserModel.findOne({ email: NEW_USER.email }))?.role).toBe(ROLE.USER);
    });

    it('rejects a duplicate email with 409 CONFLICT', async () => {
      await h.request().post('/api/auth/register').send(NEW_USER).expect(201);
      const again = await h
        .request()
        .post('/api/auth/register')
        .send({ ...NEW_USER, email: 'ADA@example.com' });

      expect(again.status).toBe(409);
      expect(errorCode(again.body)).toBe(ERROR_CODE.CONFLICT);
    });

    it('rejects a weak password with field details', async () => {
      const response = await h
        .request()
        .post('/api/auth/register')
        .send({ ...NEW_USER, password: 'short' });

      expect(response.status).toBe(400);
      expect(errorCode(response.body)).toBe(ERROR_CODE.VALIDATION_ERROR);
      expect(JSON.stringify(response.body)).toContain('password');
    });

    it('logs in with the right password', async () => {
      const user = await h.createUser({ email: 'login@example.com' });
      const response = await h
        .request()
        .post('/api/auth/login')
        .send({ email: user.email, password: TEST_PASSWORD });

      expect(response.status).toBe(200);
      expect(envelopeData<{ user: { id: string } }>(response.body).user.id).toBe(user.id);
      expect(refreshCookieValue(response)).toBeDefined();
    });

    it('answers a wrong password and an unknown email the same way (401)', async () => {
      const user = await h.createUser();
      const wrongPassword = await h
        .request()
        .post('/api/auth/login')
        .send({ email: user.email, password: 'Wrong-password1' });
      const unknownEmail = await h
        .request()
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: TEST_PASSWORD });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(errorCode(wrongPassword.body)).toBe(ERROR_CODE.UNAUTHORIZED);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });

    it('rate limits repeated login attempts', async () => {
      const attempt = () =>
        h.request().post('/api/auth/login').send({ email: 'x@example.com', password: 'nope' });
      for (let i = 0; i < 10; i += 1) expect((await attempt()).status).toBe(401);

      const limited = await attempt();
      expect(limited.status).toBe(429);
      expect(errorCode(limited.body)).toBe(ERROR_CODE.RATE_LIMITED);
    });
  });

  describe('secrets never leave the server', () => {
    it('keeps the password hash and the raw refresh token out of every response and the database', async () => {
      const register = await h.request().post('/api/auth/register').send(NEW_USER);
      const accessToken = envelopeData<{ accessToken: string }>(register.body).accessToken;
      const refreshToken = refreshCookieValue(register);
      const login = await h
        .request()
        .post('/api/auth/login')
        .send({ email: NEW_USER.email, password: NEW_USER.password });
      const me = await h
        .request()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);
      const refresh = await h.request().post('/api/auth/refresh').set(withCookie(refreshToken));

      for (const response of [register, login, me, refresh]) {
        const text = JSON.stringify(response.body);
        expect(text).not.toMatch(/passwordHash|\$2[aby]\$/);
      }
      const sessions = await SessionModel.find().lean();
      expect(sessions.length).toBeGreaterThan(0);
      expect(JSON.stringify(sessions)).not.toContain(refreshToken);
      const stored = await UserModel.findOne({ email: NEW_USER.email }).select('+passwordHash');
      expect(stored?.passwordHash).not.toBe(NEW_USER.password);
    });
  });

  describe('access control', () => {
    it('rejects a protected route without a token (401)', async () => {
      const response = await h.request().get('/api/bookings/me');

      expect(response.status).toBe(401);
      expect(errorCode(response.body)).toBe(ERROR_CODE.UNAUTHORIZED);
    });

    it('rejects a malformed token (401 UNAUTHORIZED, not TOKEN_EXPIRED)', async () => {
      const response = await h
        .request()
        .get('/api/bookings/me')
        .set('Authorization', 'Bearer not.a.jwt');

      expect(response.status).toBe(401);
      expect(errorCode(response.body)).toBe(ERROR_CODE.UNAUTHORIZED);
    });

    it('answers an expired access token with TOKEN_EXPIRED so the client can refresh', async () => {
      const user = await h.createUser();
      await h.request().get('/api/auth/me').set(bearer(user)).expect(200);

      h.clock.advanceMinutes(16); // access tokens live 15 minutes
      const response = await h.request().get('/api/auth/me').set(bearer(user));

      expect(response.status).toBe(401);
      expect(errorCode(response.body)).toBe(ERROR_CODE.TOKEN_EXPIRED);
    });

    it('answers a token for a deleted user with 401', async () => {
      const user = await h.createUser();
      await UserModel.deleteOne({ _id: user.id });

      const response = await h.request().get('/api/auth/me').set(bearer(user));
      expect(response.status).toBe(401);
    });

    it('forbids a user from every admin route (403) and lets an admin in', async () => {
      const user = await h.createUser();
      const admin = await h.createUser({ role: ROLE.ADMIN });
      const adminRoutes = [
        ['get', '/api/admin/courses'],
        ['post', '/api/admin/courses'],
        ['get', '/api/admin/bookings'],
        ['get', '/api/admin/payments'],
        ['post', '/api/admin/reconcile'],
      ] as const;

      for (const [method, path] of adminRoutes) {
        const response = await h.request()[method](path).set(bearer(user));
        expect(response.status, `${method} ${path}`).toBe(403);
        expect(errorCode(response.body)).toBe(ERROR_CODE.FORBIDDEN);
      }
      await h.request().get('/api/admin/courses').set(bearer(admin)).expect(200);
    });
  });

  describe('refresh tokens', () => {
    async function loginAs(email: string) {
      return h.request().post('/api/auth/login').send({ email, password: TEST_PASSWORD });
    }

    it('rotates the refresh token on every refresh', async () => {
      const user = await h.createUser();
      const first = refreshCookieValue(await loginAs(user.email));

      const refreshed = await h.request().post('/api/auth/refresh').set(withCookie(first));
      const second = refreshCookieValue(refreshed);

      expect(refreshed.status).toBe(200);
      expect(envelopeData<{ accessToken: string }>(refreshed.body).accessToken).toEqual(
        expect.any(String),
      );
      expect(second).toBeDefined();
      expect(second).not.toBe(first);

      // The new token works, and is rotated again.
      const third = await h.request().post('/api/auth/refresh').set(withCookie(second));
      expect(third.status).toBe(200);
    });

    it('revokes every session of the user when an old refresh token is reused', async () => {
      const user = await h.createUser();
      const first = refreshCookieValue(await loginAs(user.email));
      const second = refreshCookieValue(
        await h.request().post('/api/auth/refresh').set(withCookie(first)),
      );
      const otherDevice = refreshCookieValue(await loginAs(user.email));

      // The first token was already rotated away: presenting it again is theft or a stale copy.
      const replay = await h.request().post('/api/auth/refresh').set(withCookie(first));
      expect(replay.status).toBe(401);
      expect(errorCode(replay.body)).toBe(ERROR_CODE.UNAUTHORIZED);

      for (const token of [second, otherDevice]) {
        const response = await h.request().post('/api/auth/refresh').set(withCookie(token));
        expect(response.status).toBe(401);
      }
      expect(await SessionModel.countDocuments({ user: user.id, revokedAt: null })).toBe(0);
    });

    it('lets only one of two parallel refreshes with the same token win', async () => {
      const user = await h.createUser();
      const token = refreshCookieValue(await loginAs(user.email));

      const responses = await Promise.all([
        h.request().post('/api/auth/refresh').set(withCookie(token)),
        h.request().post('/api/auth/refresh').set(withCookie(token)),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 401]);
    });

    it('rejects an expired session and a missing or unknown cookie', async () => {
      const user = await h.createUser();
      const token = refreshCookieValue(await loginAs(user.email));

      expect((await h.request().post('/api/auth/refresh')).status).toBe(401);
      expect(
        (await h.request().post('/api/auth/refresh').set(withCookie('unknown-token'))).status,
      ).toBe(401);

      h.clock.advanceMinutes(8 * 24 * 60); // refresh tokens live 7 days
      const expired = await h.request().post('/api/auth/refresh').set(withCookie(token));
      expect(expired.status).toBe(401);
    });

    it('logout invalidates the refresh token and clears the cookie', async () => {
      const user = await h.createUser();
      const token = refreshCookieValue(await loginAs(user.email));

      const logout = await h.request().post('/api/auth/logout').set(withCookie(token));
      expect(logout.status).toBe(200);
      expect(refreshCookieValue(logout)).toBeUndefined();

      const refresh = await h.request().post('/api/auth/refresh').set(withCookie(token));
      expect(refresh.status).toBe(401);
    });
  });
});
