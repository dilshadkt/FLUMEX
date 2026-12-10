import type { UserDto } from '@app/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { FullPageLoader } from '@/components/feedback/LoadingState';
import { useToast } from '@/components/ui/Toast';
import { refreshSession } from '@/lib/apiClient';
import { authSession } from '@/lib/authSession';
import { AuthContext, type AuthContextValue } from './AuthContext';

/**
 * Restores the session from the refresh cookie on start-up and mirrors the in-memory session
 * into React state. Route guards read this state, so when a refresh fails mid-session the user
 * is sent to /login?redirect=… by ProtectedRoute without any extra code.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [user, setUser] = useState<UserDto | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [hasLoggedOut, setHasLoggedOut] = useState(false);

  useEffect(() => {
    return authSession.subscribe((nextUser, reason) => {
      setUser(nextUser);
      setHasLoggedOut(reason === 'logout');
      if (reason === 'logout' || reason === 'expired') queryClient.clear();
      if (reason === 'expired') toast.info('Your session has ended', 'Please log in again.');
    });
  }, [queryClient, toast]);

  useEffect(() => {
    let active = true;
    // refreshSession() shares one in-flight call, so StrictMode's double effect sends one request.
    void refreshSession().finally(() => {
      if (active) setIsRestoring(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status: isRestoring ? 'loading' : user ? 'authenticated' : 'anonymous',
      hasLoggedOut,
    }),
    [user, isRestoring, hasLoggedOut],
  );

  if (isRestoring) return <FullPageLoader label="Restoring your session…" />;
  return <AuthContext value={value}>{children}</AuthContext>;
}
