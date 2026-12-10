import type { UserDto } from '@app/shared';
import { createContext } from 'react';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: UserDto | null;
  /** True after the user chose to log out, as opposed to a session that expired. */
  hasLoggedOut?: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
