import { courseListQuerySchema, idOrSlugParamsSchema } from '@app/shared';
import { Router, type RequestHandler } from 'express';
import { validate } from '../../middleware/validate';
import type { CourseController } from './course.controller';

/** Public catalogue (published courses only), plus a recorded course's video for its buyers. */
export function createCourseRouter(
  controller: CourseController,
  authenticate: RequestHandler,
): Router {
  const router = Router();
  router.get('/', validate({ query: courseListQuerySchema }), controller.listPublished);
  router.get('/:idOrSlug', validate({ params: idOrSlugParamsSchema }), controller.getPublished);
  router.get(
    '/:idOrSlug/video',
    authenticate,
    validate({ params: idOrSlugParamsSchema }),
    controller.getVideo,
  );
  return router;
}
