import {
  BOOKING_STATUS,
  COURSE_STATUS,
  COURSE_TYPE,
  courseTypeIssues,
  CURRENCY,
  ERROR_CODE,
  isRecordedType,
  ROLE,
  type AdminCourseDto,
  type AdminCourseListQuery,
  type AdminSettableCourseStatus,
  type CourseDto,
  type CourseListQuery,
  type CourseSort,
  type CourseTypeIssue,
  type CourseVideoDto,
  type CreateCourseInput,
  type Paginated,
  type UpdateCourseInput,
} from '@app/shared';
import type { PipelineStage, QueryFilter } from 'mongoose';
import type { AuthUser } from '../../types/express';
import { AppError } from '../../utils/AppError';
import { addDays, type Clock } from '../../utils/clock';
import { isObjectIdString, toObjectId } from '../../utils/ids';
import { isDuplicateKeyError } from '../../utils/mongoErrors';
import { skipFor, toPaginated } from '../../utils/pagination';
import { escapeRegex, slugify } from '../../utils/text';
import { withTransaction } from '../../utils/withTransaction';
import { BookingModel } from '../bookings/booking.model';
import { toAdminCourseDto, toCourseDto, toCourseVideoDto } from './course.mapper';
import { CourseModel, type CourseDocumentLean, type CourseRecord } from './course.model';
import { ENROLLED_RANK } from './course.seats';

const COURSE_NOT_FOUND = 'Course not found';
const END_BEFORE_START = 'End date must be after the start date';
const FALLBACK_SLUG = 'course';
const SLUG_INSERT_ATTEMPTS = 3;
/** "Popular" counts the bookings made in this many days. */
const POPULAR_WINDOW_DAYS = 30;

/** The schedule and seat fields: set for a workshop, all `null` for a recorded course. */
type ScheduleFields = Pick<
  CourseRecord,
  'startDate' | 'endDate' | 'location' | 'capacity' | 'seatsAvailable' | 'videoUrl'
>;

type CommonFields = Partial<
  Pick<CourseRecord, 'title' | 'description' | 'type' | 'price' | 'instructor' | 'thumbnailUrl'>
>;

const RECORDED_SCHEDULE = {
  startDate: null,
  endDate: null,
  location: null,
  capacity: null,
  seatsAvailable: null,
} as const;

function notFound(): AppError {
  return new AppError(ERROR_CODE.NOT_FOUND, COURSE_NOT_FOUND);
}

function invalid(details: { path: string; message: string }[]): AppError {
  return new AppError(ERROR_CODE.VALIDATION_ERROR, 'Some fields are invalid', { details });
}

function throwIfIssues(issues: CourseTypeIssue[]): void {
  if (issues.length > 0) throw invalid(issues);
}

function byIdOrSlug(idOrSlug: string): QueryFilter<CourseRecord> {
  return isObjectIdString(idOrSlug)
    ? { $or: [{ _id: toObjectId(idOrSlug) }, { slug: idOrSlug }] }
    : { slug: idOrSlug };
}

/** Search, type and upcoming filters shared by the public and admin listings. */
function listFilter(query: CourseListQuery, now: Date): QueryFilter<CourseRecord> {
  const conditions: QueryFilter<CourseRecord>[] = [];
  if (query.type) conditions.push({ type: query.type });
  // Recorded courses can always be started, so "upcoming" only drops past workshops.
  if (query.upcoming) {
    conditions.push({
      $or: [{ type: { $ne: COURSE_TYPE.WORKSHOP } }, { startDate: { $gt: now } }],
    });
  }
  if (query.search) {
    // Substring match (like the mock API) so a debounced partial word already finds results.
    const pattern = { $regex: escapeRegex(query.search), $options: 'i' };
    conditions.push({ $or: [{ title: pattern }, { description: pattern }] });
  }
  return conditions.length > 0 ? { $and: conditions } : {};
}

/** Bookings still holding a seat that were made since `since`, per course. */
function recentBookingsRank(since: Date): PipelineStage[] {
  return [
    {
      $lookup: {
        from: BookingModel.collection.name,
        let: { courseId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$course', '$$courseId'] },
                  { $eq: ['$isActive', true] },
                  { $gte: ['$createdAt', since] },
                ],
              },
            },
          },
          { $count: 'count' },
        ],
        as: 'recentBookings',
      },
    },
    { $addFields: { rank: { $ifNull: [{ $arrayElemAt: ['$recentBookings.count', 0] }, 0] } } },
  ];
}

/** One page of courses in the requested order; ties go to the soonest session. */
function findSorted(
  filter: QueryFilter<CourseRecord>,
  sort: CourseSort,
  page: { page: number; limit: number },
  now: Date,
) {
  const rank: PipelineStage[] =
    sort === 'soonest'
      ? [{ $sort: { startDate: 1, _id: 1 } }]
      : [
          ...(sort === 'popular'
            ? recentBookingsRank(addDays(now, -POPULAR_WINDOW_DAYS))
            : [{ $addFields: { rank: ENROLLED_RANK } }]),
          { $addFields: { enrolledRank: ENROLLED_RANK } },
          { $sort: { rank: -1, enrolledRank: -1, startDate: 1, _id: 1 } },
        ];
  return CourseModel.aggregate<CourseDocumentLean>([
    { $match: filter },
    ...rank,
    { $skip: skipFor(page) },
    { $limit: page.limit },
  ]);
}

function commonFields(input: UpdateCourseInput): CommonFields {
  const fields: CommonFields = {};
  if (input.title !== undefined) fields.title = input.title;
  if (input.description !== undefined) fields.description = input.description;
  if (input.type !== undefined) fields.type = input.type;
  if (input.price !== undefined) fields.price = input.price;
  if (input.instructor !== undefined) fields.instructor = input.instructor;
  if (input.thumbnailUrl !== undefined) fields.thumbnailUrl = input.thumbnailUrl;
  return fields;
}

/** `$literal` stops a value such as "$100 off" being read as a field path in a pipeline. */
function asPipelineLiterals(fields: object): Record<string, { $literal: unknown }> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, { $literal: value as unknown }]),
  );
}

function toDate(value: string | null | undefined, current: Date | null): Date | null {
  if (value === undefined) return current;
  return value ? new Date(value) : null;
}

export function createCourseService(deps: { clock: Clock }) {
  const { clock } = deps;

  async function findSlugsLike(base: string): Promise<Set<string>> {
    const courses = await CourseModel.find(
      { slug: { $regex: `^${escapeRegex(base)}(-\\d+)?$` } },
      { slug: 1 },
    ).lean();
    return new Set(courses.map((course) => course.slug));
  }

  /** Inserts with the first free `slug`, `slug-2`, … A concurrent insert of the same slug retries. */
  async function insertWithUniqueSlug(
    fields: Omit<CourseRecord, 'slug' | 'createdAt' | 'updatedAt'>,
  ) {
    const base = slugify(fields.title) || FALLBACK_SLUG;
    for (let attempt = 1; ; attempt += 1) {
      const taken = await findSlugsLike(base);
      let suffix = 1;
      let slug = base;
      while (taken.has(slug)) slug = `${base}-${++suffix}`;
      try {
        return await CourseModel.create({ ...fields, slug });
      } catch (error) {
        if (!isDuplicateKeyError(error, 'slug') || attempt >= SLUG_INSERT_ATTEMPTS) throw error;
      }
    }
  }

  async function findCourseOr404(id: string) {
    const course = await CourseModel.findById(id).lean();
    if (!course) throw notFound();
    return course;
  }

  async function setFields(id: string, fields: object): Promise<AdminCourseDto> {
    const updated = await CourseModel.findByIdAndUpdate(
      id,
      { $set: fields },
      { returnDocument: 'after', runValidators: true },
    ).lean();
    if (!updated) throw notFound();
    return toAdminCourseDto(updated);
  }

  /**
   * A capacity change is one guarded pipeline update: it applies only while the new
   * capacity still covers the seats already taken, and shifts `seatsAvailable` by the same
   * delta, so it cannot race a booking.
   */
  async function setFieldsWithCapacity(
    id: string,
    fields: object,
    newCapacity: number,
  ): Promise<AdminCourseDto> {
    const updated = await CourseModel.findOneAndUpdate(
      {
        _id: toObjectId(id),
        $expr: { $gte: [newCapacity, { $subtract: ['$capacity', '$seatsAvailable'] }] },
      },
      [
        {
          $set: {
            ...asPipelineLiterals(fields),
            seatsAvailable: {
              $add: ['$seatsAvailable', { $subtract: [newCapacity, '$capacity'] }],
            },
            capacity: newCapacity,
          },
        },
      ],
      { returnDocument: 'after', updatePipeline: true },
    ).lean();
    if (updated) return toAdminCourseDto(updated);

    const latest = await findCourseOr404(id);
    const bookedSeats = (latest.capacity ?? 0) - (latest.seatsAvailable ?? 0);
    throw new AppError(
      ERROR_CODE.CONFLICT,
      `Capacity cannot be lower than the seats already booked (${bookedSeats})`,
      {
        details: [{ path: 'capacity', message: `At least ${bookedSeats} seats are booked` }],
        meta: { bookedSeats },
      },
    );
  }

  return {
    /** Published courses only, soonest first unless another sort is asked for. */
    async listPublished(query: CourseListQuery): Promise<Paginated<CourseDto>> {
      const now = clock();
      const filter = { ...listFilter(query, now), status: COURSE_STATUS.PUBLISHED };
      const [courses, total] = await Promise.all([
        findSorted(filter, query.sort ?? 'soonest', query, now),
        CourseModel.countDocuments(filter),
      ]);
      return toPaginated(courses.map(toCourseDto), total, query);
    },

    /** By id or slug, published only: anything else is a 404 so drafts stay invisible. */
    async getPublished(idOrSlug: string): Promise<CourseDto> {
      const course = await CourseModel.findOne({
        ...byIdOrSlug(idOrSlug),
        status: COURSE_STATUS.PUBLISHED,
      }).lean();
      if (!course) throw notFound();
      return toCourseDto(course);
    },

    /**
     * A recorded course's video, for an admin or a learner with a confirmed booking. A buyer
     * keeps access if the course is unpublished later; to anyone else a hidden course is a 404.
     */
    async getVideo(idOrSlug: string, user: AuthUser): Promise<CourseVideoDto> {
      const course = await CourseModel.findOne({
        ...byIdOrSlug(idOrSlug),
        type: { $ne: COURSE_TYPE.WORKSHOP },
      }).lean();
      if (!course) throw notFound();
      if (user.role === ROLE.ADMIN) return toCourseVideoDto(course);

      const enrolled = await BookingModel.exists({
        user: toObjectId(user.id),
        course: course._id,
        status: BOOKING_STATUS.CONFIRMED,
      });
      if (enrolled) return toCourseVideoDto(course);
      if (course.status !== COURSE_STATUS.PUBLISHED) throw notFound();
      throw new AppError(ERROR_CODE.FORBIDDEN, 'Buy this course to watch it');
    },

    /** Every status, newest first. */
    async listForAdmin(query: AdminCourseListQuery): Promise<Paginated<AdminCourseDto>> {
      const filter = listFilter(query, clock());
      if (query.status) filter.status = query.status;
      const [courses, total] = await Promise.all([
        CourseModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .lean(),
        CourseModel.countDocuments(filter),
      ]);
      return toPaginated(courses.map(toAdminCourseDto), total, query);
    },

    async getForAdmin(id: string): Promise<AdminCourseDto> {
      return toAdminCourseDto(await findCourseOr404(id));
    },

    async create(input: CreateCourseInput, adminId: string): Promise<AdminCourseDto> {
      const schedule: ScheduleFields = isRecordedType(input.type)
        ? { ...RECORDED_SCHEDULE, videoUrl: input.videoUrl ?? null }
        : {
            startDate: input.startDate ? new Date(input.startDate) : null,
            endDate: input.endDate ? new Date(input.endDate) : null,
            location: input.location ?? null,
            capacity: input.capacity ?? null,
            seatsAvailable: input.capacity ?? null,
            videoUrl: null,
          };
      const created = await insertWithUniqueSlug({
        title: input.title,
        description: input.description,
        type: input.type,
        price: input.price,
        currency: CURRENCY.INR,
        instructor: input.instructor,
        thumbnailUrl: input.thumbnailUrl ?? null,
        ...schedule,
        enrolledCount: 0,
        status: input.status ?? COURSE_STATUS.DRAFT,
        createdBy: toObjectId(adminId),
      });
      return toAdminCourseDto(created.toObject());
    },

    /**
     * Edits fields. The stored course merged with the change must still be complete for its
     * type. The type itself can change only while the course has no bookings, since a
     * recorded course has no seats to hand back. Price changes never touch existing bookings
     * (they keep their amount snapshot).
     */
    async update(id: string, input: UpdateCourseInput): Promise<AdminCourseDto> {
      const current = await findCourseOr404(id);
      const type = input.type ?? current.type;
      const typeChanged = type !== current.type;
      if (typeChanged && (await BookingModel.exists({ course: current._id }))) {
        throw new AppError(
          ERROR_CODE.CONFLICT,
          'This course has bookings, so it cannot change between recorded and live.',
          { details: [{ path: 'type', message: 'It already has bookings' }] },
        );
      }
      const common = commonFields(input);

      if (isRecordedType(type)) {
        const videoUrl = input.videoUrl === undefined ? current.videoUrl : input.videoUrl;
        throwIfIssues(courseTypeIssues({ type, videoUrl }));
        return setFields(id, {
          ...common,
          ...RECORDED_SCHEDULE,
          videoUrl,
          // Documents from before `enrolledCount` existed get it here.
          enrolledCount: typeof current.enrolledCount === 'number' ? current.enrolledCount : 0,
        });
      }

      // A workshop. Coming from a recorded course, nothing is stored yet for these fields.
      const startDate = toDate(input.startDate, typeChanged ? null : current.startDate);
      const endDate = toDate(input.endDate, typeChanged ? null : current.endDate);
      const location = input.location === undefined ? current.location : input.location;
      const capacity = input.capacity ?? (typeChanged ? null : current.capacity);
      throwIfIssues(courseTypeIssues({ type, startDate, location, capacity }));
      if (endDate && startDate && endDate <= startDate) {
        throw invalid([{ path: 'endDate', message: END_BEFORE_START }]);
      }
      const fields = { ...common, startDate, endDate, location, videoUrl: null };

      // No bookings (checked above), so the seat counter simply starts full.
      if (typeChanged) {
        return setFields(id, { ...fields, capacity, seatsAvailable: capacity, enrolledCount: 0 });
      }
      if (input.capacity === undefined || input.capacity === null) return setFields(id, fields);
      return setFieldsWithCapacity(id, fields, input.capacity);
    },

    async setStatus(id: string, status: AdminSettableCourseStatus): Promise<AdminCourseDto> {
      const updated = await CourseModel.findByIdAndUpdate(
        id,
        { $set: { status } },
        { returnDocument: 'after' },
      ).lean();
      if (!updated) throw notFound();
      return toAdminCourseDto(updated);
    },

    /**
     * Only a course that never had a booking can be deleted; otherwise it is unpublished.
     * In a transaction, a booking racing the delete conflicts on the course document, so
     * one of the two retries and sees the other's result.
     */
    async remove(id: string): Promise<void> {
      await withTransaction(async (session) => {
        const hasBookings = await BookingModel.exists({ course: toObjectId(id) }).session(session);
        if (hasBookings) {
          throw new AppError(
            ERROR_CODE.CONFLICT,
            'This course has bookings, so it cannot be deleted. Unpublish it instead.',
          );
        }
        const result = await CourseModel.deleteOne({ _id: toObjectId(id) }, { session });
        if (result.deletedCount === 0) throw notFound();
      });
    },
  };
}

export type CourseService = ReturnType<typeof createCourseService>;
