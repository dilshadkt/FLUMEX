export const REDIRECT_PARAM = 'redirect';

/**
 * Only same-app paths are followed after login, so `?redirect=` cannot send the user to
 * another site (`//evil.com` and `/\evil.com` are rejected too).
 */
export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
  if (!value?.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}

export function loginPathWithRedirect(currentPath: string): string {
  return `/login?${new URLSearchParams({ [REDIRECT_PARAM]: currentPath }).toString()}`;
}
