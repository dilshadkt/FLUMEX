import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@app/shared';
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
import { DemoAccounts } from '../components/DemoAccounts';
import { useLogin } from '../hooks';

const LOGIN_FIELDS = ['email', 'password'] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get(REDIRECT_PARAM));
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
      onSuccess: () => {
        void navigate(redirectTo, { replace: true });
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
          <Link to={registerLink} className="font-medium text-brand-700 hover:underline">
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
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message} required>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </FormField>
        <Button type="submit" fullWidth isLoading={login.isPending}>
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
