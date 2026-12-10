import {
  adminBookingsQuerySchema,
  adminCourseListQuerySchema,
  adminPaymentsQuerySchema,
  BOOKING_STATUS,
  COURSE_STATUS,
  courseTypeIssues,
  createCourseSchema,
  CURRENCY,
  ERROR_CODE,
  idParamsSchema,
  isRecordedType,
  updateCourseSchema,
  updateCourseStatusSchema,
  type CourseTypeIssue,
  type ReconciliationSummary,
} from '@app/shared';
import { MOCK_CONFIG } from '../config';
import { db, type MockCourse } from '../db';
import { toAdminBookingDto, toAdminCourseDto, toAdminPaymentDto } from '../dto';
import {
  MockApiError,
  ok,
  paginate,
  parseInput,
  readJson,
  readQuery,
  requireAdmin,
  route,
} from '../http';
import { objectId, slugify } from '../ids';
import { confirmPayment } from '../logic';
import { matchesListQuery } from './courses';

const END_OF_DAY_MS = 24 * 60 * 60 * 1000 - 1;
const INVALID = 'Some fields are invalid';

function throwIfIssues(issues: CourseTypeIssue[]): void {
  if (issues.length > 0) throw new MockApiError(ERROR_CODE.VALIDATION_ERROR, INVALID, issues);
}

function findCourseOr404(id: string): MockCourse {
  const course = db.courses.find((candidate) => candidate.id === id);
  if (!course) throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Course not found');
  return course;
}

function uniqueSlug(title: string): string {
  const base = slugify(title) || 'course';
  let slug = base;
  for (let suffix = 2; db.courses.some((course) => course.slug === slug); suffix += 1)
    slug = `${base}-${suffix}`;
  return slug;
}

export const adminHandlers = [
  route('get', '/admin/courses', ({ request }) => {
    requireAdmin(request);
    const query = parseInput(adminCourseListQuerySchema, readQuery(request));
    const now = Date.now();
    const courses = db.courses
      .filter((course) => matchesListQuery(course, query, now))
      .filter((course) => !query.status || course.status === query.status)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toAdminCourseDto);
    return ok(paginate(courses, query.page, query.limit));
  }),

  route('get', '/admin/courses/:id', ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    return ok(toAdminCourseDto(findCourseOr404(id)));
  }),

  route('post', '/admin/courses', async ({ request }) => {
    const admin = requireAdmin(request);
    const input = parseInput(createCourseSchema, await readJson(request));
    const nowIso = new Date().toISOString();
    const recorded = isRecordedType(input.type);
    const course: MockCourse = {
      id: objectId(),
      slug: uniqueSlug(input.title),
      title: input.title,
      description: input.description,
      type: input.type,
      price: input.price,
      currency: CURRENCY.INR,
      startDate: recorded ? null : (input.startDate ?? null),
      endDate: recorded ? null : (input.endDate ?? null),
      location: recorded ? null : (input.location ?? null),
      instructor: input.instructor,
      thumbnailUrl: input.thumbnailUrl ?? null,
      capacity: recorded ? null : (input.capacity ?? null),
      seatsAvailable: recorded ? null : (input.capacity ?? null),
      enrolledCount: 0,
      videoUrl: recorded ? (input.videoUrl ?? null) : null,
      status: input.status ?? COURSE_STATUS.DRAFT,
      createdBy: admin.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.courses.push(course);
    return ok(toAdminCourseDto(course), 201);
  }),

  route('patch', '/admin/courses/:id', async ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    const input = parseInput(updateCourseSchema, await readJson(request));
    const course = findCourseOr404(id);
    const type = input.type ?? course.type;
    const typeChanged = type !== course.type;
    // A recorded course has no seats to hand back, so the type is fixed once anyone booked.
    if (typeChanged && db.bookings.some((booking) => booking.courseId === id)) {
      throw new MockApiError(
        ERROR_CODE.CONFLICT,
        'This course has bookings, so it cannot change between recorded and live.',
        [{ path: 'type', message: 'It already has bookings' }],
      );
    }

    // Everything is checked before anything is written, like the server's single update.
    let schedule: Pick<
      MockCourse,
      'startDate' | 'endDate' | 'location' | 'capacity' | 'seatsAvailable' | 'videoUrl'
    >;
    if (isRecordedType(type)) {
      const videoUrl = input.videoUrl === undefined ? course.videoUrl : input.videoUrl;
      throwIfIssues(courseTypeIssues({ type, videoUrl }));
      schedule = {
        startDate: null,
        endDate: null,
        location: null,
        capacity: null,
        seatsAvailable: null,
        videoUrl,
      };
    } else {
      // Coming from a recorded course, nothing is stored yet for these fields.
      const keep = <T>(value: T | undefined, current: T | null): T | null =>
        value === undefined ? (typeChanged ? null : current) : value;
      const startDate = keep(input.startDate, course.startDate);
      const endDate = keep(input.endDate, course.endDate);
      const location = keep(input.location, course.location);
      const capacity = input.capacity ?? (typeChanged ? null : course.capacity);
      throwIfIssues(courseTypeIssues({ type, startDate, location, capacity }));
      if (endDate && startDate && Date.parse(endDate) <= Date.parse(startDate)) {
        throw new MockApiError(ERROR_CODE.VALIDATION_ERROR, INVALID, [
          { path: 'endDate', message: 'End date must be after the start date' },
        ]);
      }

      let seatsAvailable = typeChanged ? capacity : course.seatsAvailable;
      if (!typeChanged && capacity !== null && course.capacity !== null) {
        const bookedSeats = course.capacity - (course.seatsAvailable ?? course.capacity);
        if (capacity < bookedSeats) {
          throw new MockApiError(
            ERROR_CODE.CONFLICT,
            `Capacity cannot be lower than the seats already booked (${bookedSeats})`,
            [{ path: 'capacity', message: `At least ${bookedSeats} seats are booked` }],
            { bookedSeats },
          );
        }
        seatsAvailable = capacity - bookedSeats;
      }
      schedule = { startDate, endDate, location, capacity, seatsAvailable, videoUrl: null };
    }

    // Only validated fields are copied; existing bookings keep their price snapshot.
    Object.assign(course, schedule);
    course.type = type;
    if (typeChanged) course.enrolledCount = 0;
    if (input.title !== undefined) course.title = input.title;
    if (input.description !== undefined) course.description = input.description;
    if (input.price !== undefined) course.price = input.price;
    if (input.instructor !== undefined) course.instructor = input.instructor;
    if (input.thumbnailUrl !== undefined) course.thumbnailUrl = input.thumbnailUrl;
    course.updatedAt = new Date().toISOString();
    return ok(toAdminCourseDto(course));
  }),

  route('patch', '/admin/courses/:id/status', async ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    const { status } = parseInput(updateCourseStatusSchema, await readJson(request));
    const course = findCourseOr404(id);
    course.status = status;
    course.updatedAt = new Date().toISOString();
    return ok(toAdminCourseDto(course));
  }),

  route('delete', '/admin/courses/:id', ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    findCourseOr404(id);
    if (db.bookings.some((booking) => booking.courseId === id)) {
      throw new MockApiError(
        ERROR_CODE.CONFLICT,
        'This course has bookings, so it cannot be deleted.',
      );
    }
    db.courses = db.courses.filter((course) => course.id !== id);
    return ok(null);
  }),

  route('get', '/admin/bookings', ({ request }) => {
    requireAdmin(request);
    const query = parseInput(adminBookingsQuerySchema, readQuery(request));
    const from = query.from ? Date.parse(query.from) : null;
    const to = query.to ? Date.parse(query.to) + END_OF_DAY_MS : null;
    const bookings = db.bookings
      .map(toAdminBookingDto)
      .filter((booking) => !query.status || booking.status === query.status)
      .filter((booking) => !query.courseId || booking.course.id === query.courseId)
      .filter((booking) => !query.email || booking.user.email.includes(query.email))
      .filter((booking) => from === null || Date.parse(booking.createdAt) >= from)
      .filter((booking) => to === null || Date.parse(booking.createdAt) <= to)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return ok(paginate(bookings, query.page, query.limit));
  }),

  route('get', '/admin/payments', ({ request }) => {
    requireAdmin(request);
    const query = parseInput(adminPaymentsQuerySchema, readQuery(request));
    const payments = db.payments
      .filter((payment) => !query.status || payment.status === query.status)
      .filter((payment) => !query.bookingId || payment.bookingId === query.bookingId)
      .filter((payment) => !query.orderId || payment.razorpayOrderId === query.orderId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toAdminPaymentDto);
    return ok(paginate(payments, query.page, query.limit));
  }),

  route('post', '/admin/reconcile', ({ request }) => {
    requireAdmin(request);
    const lookbackStart = Date.now() - MOCK_CONFIG.RECONCILE_LOOKBACK_MS;
    const candidates = db.bookings.filter(
      (booking) =>
        booking.razorpayOrderId &&
        (booking.status === BOOKING_STATUS.PENDING ||
          (booking.status === BOOKING_STATUS.EXPIRED &&
            Date.parse(booking.updatedAt) >= lookbackStart)),
    );
    const summary: ReconciliationSummary = {
      checked: candidates.length,
      confirmed: 0,
      refunded: 0,
      failed: 0,
      errors: 0,
    };

    // "Ask Razorpay" for each order: captured payments not yet confirmed are the pending webhooks.
    for (const booking of candidates) {
      const captured = db.pendingWebhooks.find(
        (webhook) => webhook.orderId === booking.razorpayOrderId,
      );
      if (!captured) continue;
      const outcome = confirmPayment(captured.orderId, captured.paymentId, 'reconciliation');
      if (outcome === 'confirmed') summary.confirmed += 1;
      if (outcome === 'refunded') summary.refunded += 1;
    }
    return ok(summary);
  }),
];
