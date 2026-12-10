import {
  adminCourseListQuerySchema,
  createCourseSchema,
  idParamsSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
} from '@app/shared';
import { Router } from 'express';
import { validate } from '../../middleware/validate';
import type { CourseController } from './course.controller';

/** Mounted under `/admin`, behind `authenticate` and `authorize('admin')`. */
export function createAdminCourseRouter(controller: CourseController): Router {
  const router = Router();
  router.get('/', validate({ query: adminCourseListQuerySchema }), controller.listForAdmin);
  router.post('/', validate({ body: createCourseSchema }), controller.create);
  router.get('/:id', validate({ params: idParamsSchema }), controller.getForAdmin);
  router.patch(
    '/:id',
    validate({ params: idParamsSchema, body: updateCourseSchema }),
    controller.update,
  );
  router.patch(
    '/:id/status',
    validate({ params: idParamsSchema, body: updateCourseStatusSchema }),
    controller.setStatus,
  );
  router.delete('/:id', validate({ params: idParamsSchema }), controller.remove);
  return router;
}
