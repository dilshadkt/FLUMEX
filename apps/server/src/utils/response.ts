import type { ApiSuccess } from '@app/shared';
import type { Response } from 'express';

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
} as const;

/** Sends the success envelope `{ success: true, data }`. */
export function sendData(res: Response, data: unknown, status: number = HTTP_STATUS.OK): void {
  const body: ApiSuccess<unknown> = { success: true, data };
  res.status(status).json(body);
}
