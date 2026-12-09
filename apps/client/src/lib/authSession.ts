import type { AuthResponse, UserDto } from '@app/shared';

export type SessionChangeReason = 'login' | 'refresh' | 'logout' | 'expired';

type Listener = (user: UserDto | null, reason: SessionChangeReason) => void;

/**
 * The access token lives here, in memory only: never in localStorage, so an XSS payload
 * cannot read a stored token. The refresh token is an httpOnly cookie this code never sees.
 * React state (AuthProvider) subscribes to changes; Axios reads the token through the getter.
 */
let accessToken: string | null = null;
const listeners = new Set<Listener>();

export const authSession = {
  getAccessToken(): string | null {
    return accessToken;
  },

  start(session: AuthResponse, reason: Extract<SessionChangeReason, 'login' | 'refresh'>): void {
    accessToken = session.accessToken;
    listeners.forEach((listener) => {
      listener(session.user, reason);
    });
  },

  end(reason: Extract<SessionChangeReason, 'logout' | 'expired'>): void {
    accessToken = null;
    listeners.forEach((listener) => {
      listener(null, reason);
    });
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
