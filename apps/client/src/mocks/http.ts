import {
  ERROR_CODE,
  ERROR_HTTP_STATUS,
  toValidationDetails,
  type ApiError,
  type ApiErrorDetail,
  type ApiErrorMeta,
  type ErrorCode,
  type Paginated,
} from '@app/shared';
import { delay, http, HttpResponse } from 'msw';
import type { z } from 'zod';
import { env } from '@/lib/env';
import { MOCK_CONFIG } from './config';
import { db, saveDb, type MockUser } from './db';
import { runScheduledWork } from './logic';

/** Thrown by handlers; turned into the standard error envelope with the shared status map. */
export class MockApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: ApiErrorDetail[],
    readonly meta?: ApiErrorMeta,
  ) {
    super(message);
  }
}

export function ok(data: unknown, status = 200) {
  return HttpResponse.json({ success: true as const, data }, { status });
}

export function paginate<T>(items: readonly T[], page: number, limit: number): Paginated<T> {
  const start = (page - 1) * limit;
  return { items: items.slice(start, start + limit), page, limit, total: items.length };
}

function errorResponse(error: MockApiError) {
  const body: ApiError = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
      ...(error.meta ? { meta: error.meta } : {}),
    },
  };
  return HttpResponse.json(body, { status: ERROR_HTTP_STATUS[error.code] });
}

export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new MockApiError(
      ERROR_CODE.VALIDATION_ERROR,
      'Some fields are invalid',
      toValidationDetails(result.error),
    );
  }
  return result.data;
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new MockApiError(ERROR_CODE.VALIDATION_ERROR, 'Request body must be valid JSON');
  }
}

export function readQuery(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

const ACCESS_TOKEN_PREFIX = 'mock-access';

export function issueAccessToken(user: MockUser): string {
  return `${ACCESS_TOKEN_PREFIX}.${user.id}.${Date.now() + MOCK_CONFIG.ACCESS_TOKEN_TTL_MS}`;
}

/** Mirrors the server's `authenticate`: no token → UNAUTHORIZED, old token → TOKEN_EXPIRED. */
export function requireUser(request: Request): MockUser {
  const header = request.headers.get('Authorization') ?? '';
  const [prefix, userId, expiresAt] = header.replace(/^Bearer /, '').split('.');
  if (prefix !== ACCESS_TOKEN_PREFIX || !userId || !expiresAt) {
    throw new MockApiError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
  }
  if (Number(expiresAt) <= Date.now()) {
    throw new MockApiError(ERROR_CODE.TOKEN_EXPIRED, 'Your session has expired');
  }
  const user = db.users.find((candidate) => candidate.id === userId);
  if (!user) throw new MockApiError(ERROR_CODE.UNAUTHORIZED, 'Please log in to continue');
  return user;
}

export function requireAdmin(request: Request): MockUser {
  const user = requireUser(request);
  if (user.role !== 'admin') throw new MockApiError(ERROR_CODE.FORBIDDEN, 'Admins only');
  return user;
}

type Method = 'get' | 'post' | 'patch' | 'delete';

interface RouteContext {
  request: Request;
  params: Record<string, string>;
}

/**
 * Declares a mock endpoint under the API base path. Every call waits 300–800 ms so loading
 * states are visible, runs due background work (expiry sweep, late webhooks), and saves the db.
 */
export function route(
  method: Method,
  path: string,
  resolver: (context: RouteContext) => Promise<Response> | Response,
) {
  return http[method](`${env.apiUrl}${path}`, async ({ request, params }) => {
    await delay(
      MOCK_CONFIG.LATENCY_MIN_MS +
        Math.random() * (MOCK_CONFIG.LATENCY_MAX_MS - MOCK_CONFIG.LATENCY_MIN_MS),
    );
    const stringParams = Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, String(value)]),
    );
    try {
      runScheduledWork();
      return await resolver({ request, params: stringParams });
    } catch (error) {
      if (error instanceof MockApiError) return errorResponse(error);
      return errorResponse(
        new MockApiError(ERROR_CODE.INTERNAL_ERROR, 'Something went wrong in the mock API'),
      );
    } finally {
      saveDb();
    }
  });
}
