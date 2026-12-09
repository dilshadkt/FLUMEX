import type { UserDto } from '@app/shared';
import { createContext } from 'react';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: UserDto | null;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
