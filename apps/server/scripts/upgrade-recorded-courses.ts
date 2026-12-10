/**
 * `npm run upgrade:recorded`: brings a database seeded before recorded courses existed up to
 * date. Safe to run more than once.
 *
 * - Every course gets `enrolledCount`, recounted from its bookings that hold a seat.
 * - Every recorded course (`type: 'course'`) loses its old schedule and seat fields, and a
 *   demo course without a video gets its sample one.
 */
import { COURSE_TYPE } from '@app/shared';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { loadConfig } from '../src/config/env';
import { createLogger } from '../src/config/logger';
import { BookingModel } from '../src/modules/bookings/booking.model';
import { CourseModel } from '../src/modules/courses/course.model';
import { DEMO_VIDEOS } from './demoVideos';

async function upgrade(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  await connectDatabase(config.mongoUri, logger);

  try {
    const courses = await CourseModel.find({}, { slug: 1, type: 1, videoUrl: 1 }).lean();
    for (const course of courses) {
      const enrolledCount = await BookingModel.countDocuments({
        course: course._id,
        isActive: true,
      });
      const recorded = course.type !== COURSE_TYPE.WORKSHOP;
      await CourseModel.updateOne(
        { _id: course._id },
        {
          $set: {
            enrolledCount,
            ...(recorded
              ? {
                  startDate: null,
                  endDate: null,
                  location: null,
                  capacity: null,
                  seatsAvailable: null,
                  videoUrl: course.videoUrl ?? DEMO_VIDEOS[course.slug] ?? null,
                }
              : { videoUrl: null }),
          },
        },
      );
      logger.info({ slug: course.slug, recorded, enrolledCount }, 'Course upgraded');
    }
    logger.info({ courses: courses.length }, 'Upgrade complete');
  } finally {
    await disconnectDatabase();
  }
}

upgrade().catch((error: unknown) => {
  process.stderr.write(
    `Upgrade failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exit(1);
});
