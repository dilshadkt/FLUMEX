import { ROLE, type LoginInput, type RegisterInput } from '@app/shared';
import { useMutation } from '@tanstack/react-query';
import { useContext } from 'react';
import { authSession } from '@/lib/authSession';
import { authApi } from './api';
import { AuthContext, type AuthContextValue } from './AuthContext';

export function useAuth(): AuthContextValue & { isAdmin: boolean } {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return { ...context, isAdmin: context.user?.role === ROLE.ADMIN };
}

export function useLogin() {
  return useMutation({
    mutationFn: (input: LoginInput) => authApi.login(input),
    onSuccess: (session) => {
      authSession.start(session, 'login');
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) => authApi.register(input),
    onSuccess: (session) => {
      authSession.start(session, 'login');
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => authApi.logout(),
    // The local session ends even if the server call fails: the user asked to be logged out.
    onSettled: () => {
      authSession.end('logout');
    },
  });
}
