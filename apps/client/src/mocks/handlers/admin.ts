import {
  adminBookingsQuerySchema,
  adminCourseListQuerySchema,
  adminPaymentsQuerySchema,
  BOOKING_STATUS,
  COURSE_STATUS,
  createCourseSchema,
  CURRENCY,
  ERROR_CODE,
  idParamsSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
  type ReconciliationSummary,
} from '@app/shared';
import { MOCK_CONFIG } from '../config';
import { db, type MockCourse } from '../db';
import { toAdminBookingDto, toAdminPaymentDto, toCourseDto } from '../dto';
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
import { matchesSearch } from './courses';

const END_OF_DAY_MS = 24 * 60 * 60 * 1000 - 1;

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
      .filter((course) => matchesSearch(course, query.search))
      .filter((course) => !query.type || course.type === query.type)
      .filter((course) => !query.status || course.status === query.status)
      .filter((course) => !query.upcoming || Date.parse(course.startDate) > now)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toCourseDto);
    return ok(paginate(courses, query.page, query.limit));
  }),

  route('get', '/admin/courses/:id', ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    return ok(toCourseDto(findCourseOr404(id)));
  }),

  route('post', '/admin/courses', async ({ request }) => {
    const admin = requireAdmin(request);
    const input = parseInput(createCourseSchema, await readJson(request));
    const nowIso = new Date().toISOString();
    const course: MockCourse = {
      id: objectId(),
      slug: uniqueSlug(input.title),
      title: input.title,
      description: input.description,
      type: input.type,
      price: input.price,
      currency: CURRENCY.INR,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      location: input.location,
      instructor: input.instructor,
      thumbnailUrl: input.thumbnailUrl ?? null,
      capacity: input.capacity,
      seatsAvailable: input.capacity,
      status: input.status ?? COURSE_STATUS.DRAFT,
      createdBy: admin.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.courses.push(course);
    return ok(toCourseDto(course), 201);
  }),

  route('patch', '/admin/courses/:id', async ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    const input = parseInput(updateCourseSchema, await readJson(request));
    const course = findCourseOr404(id);

    const startDate = input.startDate ?? course.startDate;
    const endDate = input.endDate === undefined ? course.endDate : input.endDate;
    if (endDate && Date.parse(endDate) <= Date.parse(startDate)) {
      throw new MockApiError(ERROR_CODE.VALIDATION_ERROR, 'Some fields are invalid', [
        { path: 'endDate', message: 'End date must be after the start date' },
      ]);
    }

    if (input.capacity !== undefined) {
      const bookedSeats = course.capacity - course.seatsAvailable;
      if (input.capacity < bookedSeats) {
        throw new MockApiError(
          ERROR_CODE.CONFLICT,
          `Capacity cannot be lower than the seats already booked (${bookedSeats})`,
          undefined,
          { bookedSeats },
        );
      }
      course.seatsAvailable += input.capacity - course.capacity;
      course.capacity = input.capacity;
    }

    // Only validated fields are copied; existing bookings keep their price snapshot.
    if (input.title !== undefined) course.title = input.title;
    if (input.description !== undefined) course.description = input.description;
    if (input.type !== undefined) course.type = input.type;
    if (input.price !== undefined) course.price = input.price;
    if (input.location !== undefined) course.location = input.location;
    if (input.instructor !== undefined) course.instructor = input.instructor;
    if (input.thumbnailUrl !== undefined) course.thumbnailUrl = input.thumbnailUrl;
    course.startDate = startDate;
    course.endDate = endDate;
    course.updatedAt = new Date().toISOString();
    return ok(toCourseDto(course));
  }),

  route('patch', '/admin/courses/:id/status', async ({ request, params }) => {
    requireAdmin(request);
    const { id } = parseInput(idParamsSchema, params);
    const { status } = parseInput(updateCourseStatusSchema, await readJson(request));
    const course = findCourseOr404(id);
    course.status = status;
    course.updatedAt = new Date().toISOString();
    return ok(toCourseDto(course));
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
