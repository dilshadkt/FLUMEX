import type { RequestHandler } from 'express';
import type { z } from 'zod';
import type { ValidatedInput } from '../types/express';

type RequestPart = keyof ValidatedInput;
type Schemas = Partial<Record<RequestPart, z.ZodType>>;

/**
 * Parses the request parts with the shared Zod schemas. A failure reaches the error handler
 * as a ZodError (→ VALIDATION_ERROR with field details). Only the parsed output is used
 * afterwards, so unknown fields never reach a service or a query.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    const validated: ValidatedInput = {};
    if (schemas.params) validated.params = schemas.params.parse(req.params);
    if (schemas.query) validated.query = schemas.query.parse(req.query);
    if (schemas.body) validated.body = schemas.body.parse(req.body ?? {});
    req.validated = validated;
    next();
  };
}

/**
 * Reads what `validate` parsed. Pass the same schema the route validated with: it carries the
 * type. Missing input means the route forgot `validate`, a programming error.
 */
export function readValidated<S extends z.ZodType>(
  req: Express.Request,
  part: RequestPart,
  _schema: S,
): z.output<S> {
  const value = req.validated?.[part];
  if (value === undefined) throw new Error(`Route is missing validate({ ${part} })`);
  return value as z.output<S>;
}
