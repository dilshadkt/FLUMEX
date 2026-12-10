import {
  adminCourseListQuerySchema,
  courseListQuerySchema,
  createCourseSchema,
  idOrSlugParamsSchema,
  idParamsSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
} from '@app/shared';
import type { Request, Response } from 'express';
import { requireAuth } from '../../middleware/authorize';
import { readValidated } from '../../middleware/validate';
import { HTTP_STATUS, sendData } from '../../utils/response';
import type { CourseService } from './course.service';

export function createCourseController(deps: { courseService: CourseService }) {
  const { courseService } = deps;

  return {
    listPublished: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', courseListQuerySchema);
      sendData(res, await courseService.listPublished(query));
    },

    getPublished: async (req: Request, res: Response) => {
      const { idOrSlug } = readValidated(req, 'params', idOrSlugParamsSchema);
      sendData(res, await courseService.getPublished(idOrSlug));
    },

    getVideo: async (req: Request, res: Response) => {
      const { idOrSlug } = readValidated(req, 'params', idOrSlugParamsSchema);
      sendData(res, await courseService.getVideo(idOrSlug, requireAuth(req)));
    },

    listForAdmin: async (req: Request, res: Response) => {
      const query = readValidated(req, 'query', adminCourseListQuerySchema);
      sendData(res, await courseService.listForAdmin(query));
    },

    getForAdmin: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      sendData(res, await courseService.getForAdmin(id));
    },

    create: async (req: Request, res: Response) => {
      const input = readValidated(req, 'body', createCourseSchema);
      sendData(res, await courseService.create(input, requireAuth(req).id), HTTP_STATUS.CREATED);
    },

    update: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      const input = readValidated(req, 'body', updateCourseSchema);
      sendData(res, await courseService.update(id, input));
    },

    setStatus: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      const { status } = readValidated(req, 'body', updateCourseStatusSchema);
      sendData(res, await courseService.setStatus(id, status));
    },

    remove: async (req: Request, res: Response) => {
      const { id } = readValidated(req, 'params', idParamsSchema);
      await courseService.remove(id);
      sendData(res, null);
    },
  };
}

export type CourseController = ReturnType<typeof createCourseController>;
