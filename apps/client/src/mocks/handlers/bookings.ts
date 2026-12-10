import {
  BOOKING_STATUS,
  BOOKING_TRANSITION_SOURCE,
  COURSE_STATUS,
  createBookingSchema,
  ERROR_CODE,
  idParamsSchema,
  isSeatHoldingStatus,
  myBookingsQuerySchema,
  ROLE,
} from '@app/shared';
import { MOCK_CONFIG } from '../config';
import { db, type MockBooking, type MockUser } from '../db';
import { toBookingDto } from '../dto';
import {
  MockApiError,
  ok,
  paginate,
  parseInput,
  readJson,
  readQuery,
  requireUser,
  route,
} from '../http';
import { objectId } from '../ids';
import { findCourse, hasFreeSeat, takeSeat, transitionBooking } from '../logic';

const BOOKING_NOT_FOUND = 'Booking not found';

/** Owner or admin; anyone else gets 404 (not 403) so booking ids cannot be probed. */
export function findVisibleBooking(user: MockUser, bookingId: string): MockBooking {
  const booking = db.bookings.find((candidate) => candidate.id === bookingId);
  if (!booking || (booking.userId !== user.id && user.role !== ROLE.ADMIN)) {
    throw new MockApiError(ERROR_CODE.NOT_FOUND, BOOKING_NOT_FOUND);
  }
  return booking;
}

export function findOwnBooking(user: MockUser, bookingId: string): MockBooking {
  const booking = db.bookings.find(
    (candidate) => candidate.id === bookingId && candidate.userId === user.id,
  );
  if (!booking) throw new MockApiError(ERROR_CODE.NOT_FOUND, BOOKING_NOT_FOUND);
  return booking;
}

export const bookingHandlers = [
  route('post', '/bookings', async ({ request }) => {
    const user = requireUser(request);
    // Like the server: admins manage courses; only learners book them.
    if (user.role === ROLE.ADMIN) {
      throw new MockApiError(ERROR_CODE.FORBIDDEN, 'You do not have access to this resource');
    }
    const { courseId } = parseInput(createBookingSchema, await readJson(request));

    const active = db.bookings.find(
      (booking) =>
        booking.userId === user.id &&
        booking.courseId === courseId &&
        isSeatHoldingStatus(booking.status),
    );
    if (active?.status === BOOKING_STATUS.PENDING) return ok(toBookingDto(active), 200);
    if (active) {
      throw new MockApiError(
        ERROR_CODE.ALREADY_BOOKED,
        'You have already booked this course',
        undefined,
        {
          bookingId: active.id,
        },
      );
    }

    const course = findCourse(courseId);
    if (!course) throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Course not found');
    // A recorded course can be bought any time; a workshop only before it starts.
    const started = course.startDate !== null && Date.parse(course.startDate) <= Date.now();
    if (course.status !== COURSE_STATUS.PUBLISHED || started) {
      throw new MockApiError(ERROR_CODE.COURSE_NOT_BOOKABLE, 'This course is not open for booking');
    }
    if (!hasFreeSeat(course)) throw new MockApiError(ERROR_CODE.SEATS_UNAVAILABLE, 'No seats left');

    const nowIso = new Date().toISOString();
    const booking: MockBooking = {
      id: objectId(),
      userId: user.id,
      courseId,
      status: BOOKING_STATUS.PENDING,
      amount: course.price,
      currency: course.currency,
      expiresAt: new Date(Date.now() + MOCK_CONFIG.BOOKING_HOLD_MINUTES * 60_000).toISOString(),
      razorpayOrderId: null,
      paymentAttempts: 0,
      confirmedAt: null,
      cancelledAt: null,
      statusHistory: [
        {
          from: null,
          to: BOOKING_STATUS.PENDING,
          at: nowIso,
          reason: 'Seat reserved',
          source: BOOKING_TRANSITION_SOURCE.USER,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    takeSeat(course);
    db.bookings.push(booking);
    return ok(toBookingDto(booking), 201);
  }),

  route('get', '/bookings/me', ({ request }) => {
    const user = requireUser(request);
    const query = parseInput(myBookingsQuerySchema, readQuery(request));
    const bookings = db.bookings
      .filter((booking) => booking.userId === user.id)
      .filter((booking) => !query.status || booking.status === query.status)
      .filter((booking) => !query.courseId || booking.courseId === query.courseId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(toBookingDto);
    return ok(paginate(bookings, query.page, query.limit));
  }),

  route('get', '/bookings/:id', ({ request, params }) => {
    const user = requireUser(request);
    const { id } = parseInput(idParamsSchema, params);
    return ok(toBookingDto(findVisibleBooking(user, id)));
  }),

  route('post', '/bookings/:id/cancel', ({ request, params }) => {
    const user = requireUser(request);
    const { id } = parseInput(idParamsSchema, params);
    const booking = findOwnBooking(user, id);
    if (booking.status !== BOOKING_STATUS.PENDING) {
      throw new MockApiError(
        ERROR_CODE.CONFLICT,
        'Only bookings awaiting payment can be cancelled',
      );
    }
    transitionBooking(
      booking,
      BOOKING_STATUS.CANCELLED,
      'Cancelled by the user',
      BOOKING_TRANSITION_SOURCE.USER,
    );
    return ok(toBookingDto(booking));
  }),
];
