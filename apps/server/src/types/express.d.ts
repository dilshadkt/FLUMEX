import type { Role } from '@app/shared';

/** The authenticated caller, set by `authenticate`. */
export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  email: string;
}

/** Inputs parsed by `validate`. Express 5 makes `req.query` read-only, so they live here. */
export interface ValidatedInput {
  body?: unknown;
  query?: unknown;
  params?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
      validated?: ValidatedInput;
    }
  }
}
