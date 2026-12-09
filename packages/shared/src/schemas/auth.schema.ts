import { z } from 'zod';
import { FIELD_LIMITS } from '../constants/limits';
import { emailSchema } from './common.schema';

const nameSchema = z
  .string()
  .trim()
  .min(FIELD_LIMITS.NAME_MIN, {
    error: `Name must be at least ${FIELD_LIMITS.NAME_MIN} characters`,
  })
  .max(FIELD_LIMITS.NAME_MAX, {
    error: `Name must be at most ${FIELD_LIMITS.NAME_MAX} characters`,
  });

/** Password policy applied when a password is chosen (registration). */
const newPasswordSchema = z
  .string()
  .min(FIELD_LIMITS.PASSWORD_MIN, {
    error: `Password must be at least ${FIELD_LIMITS.PASSWORD_MIN} characters`,
  })
  .max(FIELD_LIMITS.PASSWORD_MAX, {
    error: `Password must be at most ${FIELD_LIMITS.PASSWORD_MAX} characters`,
  })
  .regex(/[a-z]/i, { error: 'Password must contain a letter' })
  .regex(/\d/, { error: 'Password must contain a number' });

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

/** Login does not re-check the policy, so it reveals nothing about it. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, { error: 'Enter your password' })
    .max(FIELD_LIMITS.PASSWORD_MAX, { error: 'Invalid email or password' }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
