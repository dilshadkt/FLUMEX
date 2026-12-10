import {
  adminBookingsQuerySchema,
  createBookingSchema,
  idParamsSchema,
  myBookingsQuerySchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import { requireAuth } from '../../middleware/authorize';
import { readValidated } from '../../middleware/validate';
import { HTTP_STATUS, sendData } from '../../utils/response';
import type { BookingService } from './booking.service';

export function createBookingController(deps: { bookingService: BookingService }) {
  const { bookingService } = deps;

  return {
    /** 201 with a new pending booking, or 200 with the caller's existing pending one. */
    create: async (req: Request, res: Response) => {
      const { courseId } = readValidated(req, 'body', createBookingSchema);
      const { booking, created } = await bookingService.createBooking(
        requireAuth(req).id,
        courseId,
      );
      sendData(res, booking, created ? HTTP_STATUS.CREATED : HTTP_STATUS.OK);
    },

    listMine: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', myBookingsQuerySchema);
      sendData(res, await bookingService.listMine(requireAuth(req).id, query));
    },

    get: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      sendData(res, await bookingService.getVisible(requireAuth(req), id));
    },

    cancel: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      sendData(res, await bookingService.cancel(requireAuth(req).id, id));
    },

    listForAdmin: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', adminBookingsQuerySchema);
      sendData(res, await bookingService.listForAdmin(query));
    },
  };
}

export type BookingController = ReturnType<typeof createBookingController>;
