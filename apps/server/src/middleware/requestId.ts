import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const REQUEST_ID_HEADER = 'x-request-id';
/** An incoming id is reused (for tracing across a proxy) only if it looks harmless. */
const SAFE_REQUEST_ID = /^[\w-]{8,64}$/;

/** Gives every request an id, echoed in the response header and attached to every log line. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(REQUEST_ID_HEADER);
  const id = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  req.id = id;
  res.setHeader(REQUEST_ID_HEADER, id);
  next();
};
