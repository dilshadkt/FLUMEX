/** Mock-mode settings. They mirror the server's .env defaults. */
export const MOCK_CONFIG = {
  BOOKING_HOLD_MINUTES: 15,
  MAX_PAYMENT_ATTEMPTS: 3,
  ACCESS_TOKEN_TTL_MS: 15 * 60 * 1000,
  REFRESH_TOKEN_TTL_MS: 7 * 24 * 60 * 60 * 1000,
  /** How long the "confirmed later by webhook" simulation waits before confirming. */
  SLOW_WEBHOOK_DELAY_MS: 6000,
  /** Reconciliation also re-checks expired bookings this recent. */
  RECONCILE_LOOKBACK_MS: 24 * 60 * 60 * 1000,
  LATENCY_MIN_MS: 300,
  LATENCY_MAX_MS: 800,
  STORAGE_KEY: 'flumex.mock-db.v1',
} as const;
