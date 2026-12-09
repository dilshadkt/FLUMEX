/** The only currency this platform charges in. Money is always an integer in paise. */
export const CURRENCY = {
  INR: 'INR',
} as const;

export type Currency = (typeof CURRENCY)[keyof typeof CURRENCY];

export const CURRENCIES = [CURRENCY.INR] as const;

export const PAISE_PER_RUPEE = 100;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 50,
} as const;

export const FIELD_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 80,
  EMAIL_MAX: 254,
  /** bcrypt only reads the first 72 bytes of a password. */
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
  SEARCH_MAX: 100,
  COURSE_TITLE_MIN: 3,
  COURSE_TITLE_MAX: 120,
  COURSE_DESCRIPTION_MIN: 10,
  COURSE_DESCRIPTION_MAX: 5000,
  COURSE_LOCATION_MAX: 200,
  INSTRUCTOR_MAX: 100,
  URL_MAX: 2048,
  /** ₹10,00,000 in paise: a sane ceiling that also catches rupee/paise mix-ups. */
  PRICE_MAX_PAISE: 100_000_000,
  CAPACITY_MIN: 1,
  CAPACITY_MAX: 10_000,
  PAYMENT_ERROR_CODE_MAX: 100,
  PAYMENT_ERROR_DESCRIPTION_MAX: 500,
  RAZORPAY_ID_MAX: 64,
  RAZORPAY_SIGNATURE_MAX: 256,
} as const;
