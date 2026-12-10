import { zodResolver } from '@hookform/resolvers/zod';
import { FIELD_LIMITS, registerSchema, type RegisterInput } from '@app/shared';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/apiError';
import { applyServerFieldErrors } from '@/lib/forms';
import { REDIRECT_PARAM, safeRedirectPath } from '@/lib/redirect';
import { AuthCard } from '../components/AuthCard';
import { authInputClassName } from '../components/authStyles';
import { PasswordInput } from '../components/PasswordInput';
import { useRegister } from '../hooks';

const REGISTER_FIELDS = ['name', 'email', 'password'] as const;

export function RegisterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get(REDIRECT_PARAM));
  const registerUser = useRegister();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit((values) => {
    registerUser.mutate(values, {
      onSuccess: ({ user }) => {
        toast.success(`Welcome, ${user.name}!`, 'Your account is ready.');
        void navigate(redirectTo, { replace: true });
      },
      onError: (error) => {
        applyServerFieldErrors(error, setError, REGISTER_FIELDS);
      },
    });
  });

  return (
    <AuthCard
      title="Create your account"
      description="Book courses and workshops in a few clicks."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={`/login?${new URLSearchParams({ [REDIRECT_PARAM]: redirectTo }).toString()}`}
            className="font-semibold text-ink underline underline-offset-4"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4">
        {registerUser.isError ? (
          <Alert tone="danger" title="Could not create the account">
            {errorMessage(registerUser.error)}
          </Alert>
        ) : null}
        <FormField label="Full name" error={errors.name?.message} required>
          <Input autoComplete="name" className={authInputClassName} {...register('name')} />
        </FormField>
        <FormField label="Email" error={errors.email?.message} required>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className={authInputClassName}
            {...register('email')}
          />
        </FormField>
        <FormField
          label="Password"
          error={errors.password?.message}
          hint={`At least ${FIELD_LIMITS.PASSWORD_MIN} characters, with a letter and a number.`}
          required
        >
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </FormField>
        <Button
          type="submit"
          variant="dark"
          shape="pill"
          size="lg"
          fullWidth
          isLoading={registerUser.isPending}
        >
          {registerUser.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}
