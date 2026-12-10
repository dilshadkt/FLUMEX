import { existsSync } from 'node:fs';
import { z } from 'zod';

const NODE_ENVS = ['development', 'production', 'test'] as const;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** Razorpay test-mode key ids start with this; live keys are refused in production. */
const RAZORPAY_TEST_KEY_PREFIX = 'rzp_test_';
const MIN_JWT_SECRET_LENGTH = 32;
const MIN_PRODUCTION_SECRET_LENGTH = 16;
const MIN_PRODUCTION_BCRYPT_ROUNDS = 12;
const DURATION_PATTERN = /^(\d+)([smhd])$/;
const SECONDS_PER_UNIT = { s: 1, m: 60, h: 3600, d: 86_400 } as const;

/** `15m` → 900. jsonwebtoken takes seconds, which keeps the TTL a plain number in the config. */
function durationToSeconds(value: string): number {
  const match = DURATION_PATTERN.exec(value);
  const amount = Number(match?.[1]);
  const unit = match?.[2] as keyof typeof SECONDS_PER_UNIT;
  return amount * SECONDS_PER_UNIT[unit];
}

const positiveInt = z.coerce.number().int().positive();

const envSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVS).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    CLIENT_ORIGIN: z.url(),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, { error: 'Must be a MongoDB URI' }),
    LOG_LEVEL: z.enum(LOG_LEVELS).optional(),
    /** Number of reverse proxies in front of the app, so `req.ip` (rate limits) is the client's. */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    JWT_ACCESS_SECRET: z.string().min(MIN_JWT_SECRET_LENGTH),
    JWT_ACCESS_TTL: z
      .string()
      .regex(DURATION_PATTERN, { error: 'Use a duration such as 15m' })
      .default('15m'),
    REFRESH_TOKEN_TTL_DAYS: positiveInt.max(90).default(7),
    COOKIE_SECURE: z.stringbool().default(false),
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

    RAZORPAY_KEY_ID: z.string().min(1),
    RAZORPAY_KEY_SECRET: z.string().min(1),
    RAZORPAY_WEBHOOK_SECRET: z.string().min(1),

    BOOKING_HOLD_MINUTES: positiveInt.max(120).default(15),
    BOOKING_EXPIRY_GRACE_SECONDS: z.coerce.number().int().min(0).default(60),
    MAX_PAYMENT_ATTEMPTS: positiveInt.max(10).default(3),
    EXPIRY_SWEEP_INTERVAL_MS: positiveInt.min(1000).default(60_000),
    RECONCILE_INTERVAL_MS: positiveInt.min(1000).default(300_000),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    // This project runs Razorpay in test mode only: a live key must never be loaded.
    if (!env.RAZORPAY_KEY_ID.startsWith(RAZORPAY_TEST_KEY_PREFIX)) {
      ctx.addIssue({
        code: 'custom',
        path: ['RAZORPAY_KEY_ID'],
        message: `Must be a test key (${RAZORPAY_TEST_KEY_PREFIX}…)`,
      });
    }
    for (const key of ['RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'] as const) {
      if (env[key].length < MIN_PRODUCTION_SECRET_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `Must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`,
        });
      }
    }
    if (env.BCRYPT_ROUNDS < MIN_PRODUCTION_BCRYPT_ROUNDS) {
      ctx.addIssue({
        code: 'custom',
        path: ['BCRYPT_ROUNDS'],
        message: `Must be at least ${MIN_PRODUCTION_BCRYPT_ROUNDS} in production`,
      });
    }
  });

export type RawEnv = z.input<typeof envSchema>;

function toAppConfig(env: z.output<typeof envSchema>) {
  const isProduction = env.NODE_ENV === 'production';
  return {
    nodeEnv: env.NODE_ENV,
    isProduction,
    port: env.PORT,
    clientOrigin: env.CLIENT_ORIGIN,
    mongoUri: env.MONGODB_URI,
    logLevel: env.LOG_LEVEL ?? (isProduction ? 'info' : 'debug'),
    trustProxy: env.TRUST_PROXY,
    auth: {
      jwtAccessSecret: env.JWT_ACCESS_SECRET,
      accessTokenTtlSeconds: durationToSeconds(env.JWT_ACCESS_TTL),
      refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
      // Secure cookies are mandatory in production whatever the flag says.
      cookieSecure: isProduction || env.COOKIE_SECURE,
      bcryptRounds: env.BCRYPT_ROUNDS,
    },
    razorpay: {
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
    },
    booking: {
      holdMinutes: env.BOOKING_HOLD_MINUTES,
      expiryGraceSeconds: env.BOOKING_EXPIRY_GRACE_SECONDS,
      maxPaymentAttempts: env.MAX_PAYMENT_ATTEMPTS,
    },
    jobs: {
      expirySweepIntervalMs: env.EXPIRY_SWEEP_INTERVAL_MS,
      reconcileIntervalMs: env.RECONCILE_INTERVAL_MS,
    },
  } as const;
}

export type AppConfig = ReturnType<typeof toAppConfig>;

export class InvalidConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n  ${problems.join('\n  ')}`);
    this.name = 'InvalidConfigError';
  }
}

/** Validates raw variables into the typed config. Never echoes values: they may be secrets. */
export function parseConfig(raw: Record<string, string | undefined>): AppConfig {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new InvalidConfigError(
      result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  return toAppConfig(result.data);
}

/**
 * Env files read from the working directory, highest precedence first. `loadEnvFile` never
 * overwrites a variable that is already set, so real env vars beat `.env.local`, which beats
 * `.env`. Both files are git-ignored; only `.env.example` is committed.
 */
const ENV_FILES = ['.env.local', '.env'] as const;

/** Loads the env files that exist, then validates. */
export function loadConfig(): AppConfig {
  for (const file of ENV_FILES) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  return parseConfig(process.env);
}
