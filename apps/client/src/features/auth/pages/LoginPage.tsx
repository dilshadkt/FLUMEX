import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput, ROLE } from '@app/shared';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { errorMessage } from '@/lib/apiError';
import { applyServerFieldErrors } from '@/lib/forms';
import { REDIRECT_PARAM, safeRedirectPath } from '@/lib/redirect';
import { AuthCard } from '../components/AuthCard';
import { authInputClassName } from '../components/authStyles';
import { PasswordInput } from '../components/PasswordInput';
import { DemoAccounts } from '../components/DemoAccounts';
import { useLogin } from '../hooks';

const LOGIN_FIELDS = ['email', 'password'] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedPath = searchParams.get(REDIRECT_PARAM);
  const redirectTo = safeRedirectPath(requestedPath);
  const login = useLogin();

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: ({ user }) => {
        // With nowhere asked for, an admin goes to the admin area (admins do not book courses).
        const home = user.role === ROLE.ADMIN && !requestedPath ? '/admin' : redirectTo;
        void navigate(home, { replace: true });
      },
      onError: (error) => {
        applyServerFieldErrors(error, setError, LOGIN_FIELDS);
      },
    });
  });

  const registerLink = `/register${redirectTo === '/' ? '' : `?${REDIRECT_PARAM}=${encodeURIComponent(redirectTo)}`}`;

  return (
    <AuthCard
      title="Welcome back"
      description="Log in to book seats and see your bookings."
      footer={
        <>
          New here?{' '}
          <Link to={registerLink} className="font-semibold text-ink underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        {login.isError ? (
          <Alert tone="danger" title="Could not log in">
            {errorMessage(login.error)}
          </Alert>
        ) : null}
        <FormField label="Email" error={errors.email?.message} required>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className={authInputClassName}
            {...register('email')}
          />
        </FormField>
        <FormField label="Password" error={errors.password?.message} required>
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </FormField>
        <Button
          type="submit"
          variant="dark"
          shape="pill"
          size="lg"
          fullWidth
          isLoading={login.isPending}
        >
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <DemoAccounts
        onPick={(account) => {
          setValue('email', account.email, { shouldValidate: true });
          setValue('password', account.password, { shouldValidate: true });
        }}
      />
    </AuthCard>
  );
}
