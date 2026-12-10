const DUPLICATE_KEY_CODE = 11000;

interface DuplicateKeyError {
  code: typeof DUPLICATE_KEY_CODE;
  keyPattern?: Record<string, unknown>;
}

/** MongoDB `E11000`. With `field`, only a duplicate on an index that includes that field. */
export function isDuplicateKeyError(error: unknown, field?: string): error is DuplicateKeyError {
  if (typeof error !== 'object' || error === null) return false;
  if (!('code' in error) || error.code !== DUPLICATE_KEY_CODE) return false;
  if (!field) return true;
  const keyPattern = 'keyPattern' in error ? error.keyPattern : undefined;
  return typeof keyPattern === 'object' && keyPattern !== null && field in keyPattern;
}
