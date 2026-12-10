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

/**
 * Where to go once signed in. With nowhere in particular asked for (the home page included,
 * which is what the header's Log in link sends), an admin goes to the admin area.
 */
export function pathAfterLogin(redirect: string | null, isAdmin: boolean): string {
  const path = safeRedirectPath(redirect);
  return isAdmin && path === '/' ? '/admin' : path;
}

export function loginPathWithRedirect(currentPath: string): string {
  return `/login?${new URLSearchParams({ [REDIRECT_PARAM]: currentPath }).toString()}`;
}
