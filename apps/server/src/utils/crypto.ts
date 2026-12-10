import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const RANDOM_TOKEN_BYTES = 32;

/** A random 256-bit token, URL-safe. */
export function generateRandomToken(): string {
  return randomBytes(RANDOM_TOKEN_BYTES).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hmacSha256Hex(payload: string | Buffer, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/** Constant-time string comparison. Different lengths are simply unequal. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
