import { BOOKING_STATUS, COURSE_STATUS, ERROR_CODE, ROLE, type BookingDto } from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BookingModel } from '../src/modules/bookings/booking.model';
import { CourseModel } from '../src/modules/courses/course.model';
import { addDays } from '../src/utils/clock';
import { useTestDatabase } from './helpers/database';
import {
  START_OF_TIME,
  bearer,
  countSeatHolding,
  createHarness,
  envelopeData,
  errorCode,
  type Harness,
} from './helpers/harness';

useTestDatabase();

describe('bookings', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  /**
   * The seat counter must always equal capacity minus the bookings holding a seat, and the
   * learner count must equal those bookings.
   */
  async function expectSeatInvariant(courseId: string) {
    const course = await h.getCourse(courseId);
    const holding = await countSeatHolding(course._id);
    const capacity = course.capacity ?? Number.NaN;
    expect(course.seatsAvailable).toBe(capacity - holding);
    expect(course.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(course.seatsAvailable).toBeLessThanOrEqual(capacity);
    expect(course.enrolledCount).toBe(holding);
  }

  describe('creating a booking', () => {
    it('takes one seat and returns a pending booking with a price snapshot and a hold', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 5, price: 123_400 });

      const response = await h.book(user, course._id);

      expect(response.status).toBe(201);
      const booking = envelopeData<BookingDto>(response.body);
      expect(booking).toMatchObject({
        status: BOOKING_STATUS.PENDING,
        amount: 123_400,
        currency: 'INR',
        expiresAt: new Date(START_OF_TIME.getTime() + 15 * 60_000).toISOString(),
      });
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(4);
      expect((await h.getBooking(booking.id)).isActive).toBe(true);
      await expectSeatInvariant(course._id.toString());
    });

    it('keeps the price the user booked at when the admin changes it later', async () => {
      const user = await h.createUser();
      const admin = await h.createUser({ role: ROLE.ADMIN });
      const course = await h.createCourse({ price: 50_000 });
      const bookingId = await h.bookOrFail(user, course._id);

      await h
        .request()
        .patch(`/api/admin/courses/${course._id.toString()}`)
        .set(bearer(admin))
        .send({ price: 99_900 })
        .expect(200);

      expect((await h.getBooking(bookingId)).amount).toBe(50_000);
    });

    it('does not let an admin book (admins manage courses, learners book them)', async () => {
      const admin = await h.createUser({ role: ROLE.ADMIN });
      const course = await h.createCourse({ capacity: 3 });

      const response = await h.book(admin, course._id);

      expect(response.status).toBe(403);
      expect(errorCode(response.body)).toBe(ERROR_CODE.FORBIDDEN);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(3);
    });

    it('rejects a sold-out course with SEATS_UNAVAILABLE', async () => {
      const [first, second] = [await h.createUser(), await h.createUser()];
      const course = await h.createCourse({ capacity: 1 });
      await h.bookOrFail(first, course._id);

      const response = await h.book(second, course._id);

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(ERROR_CODE.SEATS_UNAVAILABLE);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(0);
    });

    it.each([
      ['a draft course', { status: COURSE_STATUS.DRAFT }],
      ['an unpublished course', { status: COURSE_STATUS.UNPUBLISHED }],
      ['a course that has already started', { startDate: addDays(START_OF_TIME, -1) }],
    ])('rejects %s with COURSE_NOT_BOOKABLE and leaves the seats alone', async (_label, fields) => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 3, ...fields });

      const response = await h.book(user, course._id);

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(ERROR_CODE.COURSE_NOT_BOOKABLE);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(3);
      expect(await BookingModel.countDocuments()).toBe(0);
    });

    it('answers an unknown course with 404 and a malformed id with 400', async () => {
      const user = await h.createUser();

      const unknown = await h.book(user, '64b64b64b64b64b64b64b64b');
      const malformed = await h.book(user, 'not-an-id');

      expect(unknown.status).toBe(404);
      expect(errorCode(unknown.body)).toBe(ERROR_CODE.NOT_FOUND);
      expect(malformed.status).toBe(400);
      expect(errorCode(malformed.body)).toBe(ERROR_CODE.VALIDATION_ERROR);
    });

    it('requires a login', async () => {
      const course = await h.createCourse();
      const response = await h.request().post('/api/bookings').send({ courseId: course._id });
      expect(response.status).toBe(401);
    });

    it('returns the existing pending booking (200) instead of taking a second seat', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 5 });
      const first = await h.book(user, course._id);

      const again = await h.book(user, course._id);

      expect(first.status).toBe(201);
      expect(again.status).toBe(200);
      expect(envelopeData<BookingDto>(again.body).id).toBe(envelopeData<BookingDto>(first.body).id);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(4);
    });

    it('answers ALREADY_BOOKED, with the booking id, once the booking is confirmed', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);
      await BookingModel.updateOne({ _id: bookingId }, { status: BOOKING_STATUS.CONFIRMED });

      const response = await h.book(user, course._id);

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(ERROR_CODE.ALREADY_BOOKED);
      expect(
        (response.body as { error: { meta: { bookingId: string } } }).error.meta.bookingId,
      ).toBe(bookingId);
    });

    it('lets a user book again after cancelling', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const first = await h.bookOrFail(user, course._id);
      await h.request().post(`/api/bookings/${first}/cancel`).set(bearer(user)).expect(200);

      const second = await h.book(user, course._id);

      expect(second.status).toBe(201);
      expect(envelopeData<BookingDto>(second.body).id).not.toBe(first);
      await expectSeatInvariant(course._id.toString());
    });

    it('expires an unpaid hold that never reached Checkout so the user can book again at once', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const stale = await h.bookOrFail(user, course._id);
      h.clock.advanceMinutes(16);
      h.renewToken(user);

      const response = await h.book(user, course._id);

      expect(response.status).toBe(201);
      expect((await h.getBooking(stale)).status).toBe(BOOKING_STATUS.EXPIRED);
      await expectSeatInvariant(course._id.toString());
    });
  });

  describe('concurrency', () => {
    it('gives the last seat to exactly one of 20 users booking at the same moment', async () => {
      const course = await h.createCourse({ capacity: 1 });
      const users = await Promise.all(Array.from({ length: 20 }, () => h.createUser()));

      const responses = await Promise.all(users.map((user) => h.book(user, course._id)));

      const statuses = responses.map((response) => response.status);
      expect(statuses.filter((status) => status === 201)).toHaveLength(1);
      expect(statuses.filter((status) => status === 409)).toHaveLength(19);
      for (const response of responses.filter((r) => r.status === 409)) {
        expect(errorCode(response.body)).toBe(ERROR_CODE.SEATS_UNAVAILABLE);
      }
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(0);
      expect(await BookingModel.countDocuments({ course: course._id, isActive: true })).toBe(1);
      await expectSeatInvariant(course._id.toString());
    });

    it('never oversells: 12 users, 5 seats → 5 bookings', async () => {
      const course = await h.createCourse({ capacity: 5 });
      const users = await Promise.all(Array.from({ length: 12 }, () => h.createUser()));

      const responses = await Promise.all(users.map((user) => h.book(user, course._id)));

      expect(responses.filter((response) => response.status === 201)).toHaveLength(5);
      expect(responses.filter((response) => response.status === 409)).toHaveLength(7);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(0);
      await expectSeatInvariant(course._id.toString());
    });

    it('makes 10 parallel requests from one user one booking and one seat', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 5 });

      const responses = await Promise.all(
        Array.from({ length: 10 }, () => h.book(user, course._id)),
      );

      for (const response of responses) expect([200, 201]).toContain(response.status);
      expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
      expect(new Set(responses.map((r) => envelopeData<BookingDto>(r.body).id)).size).toBe(1);
      expect(await BookingModel.countDocuments({ user: user.id })).toBe(1);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(4);
      await expectSeatInvariant(course._id.toString());
    });

    it('is enforced by the database: a second active booking of the same pair cannot be inserted', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);
      const original = await h.getBooking(bookingId);

      const { _id: _unused, ...copy } = original;
      await expect(BookingModel.create({ ...copy })).rejects.toMatchObject({ code: 11_000 });
      // An inactive one is fine: history may hold many.
      await expect(BookingModel.create({ ...copy, isActive: false })).resolves.toBeDefined();
    });
  });

  describe('reading bookings', () => {
    it('lists only my bookings, newest first, with a status filter and paging', async () => {
      const [alice, bob] = [await h.createUser(), await h.createUser()];
      const [first, second, third] = [
        await h.createCourse(),
        await h.createCourse(),
        await h.createCourse(),
      ] as const;
      const ids: string[] = [];
      for (const course of [first, second, third]) {
        ids.push(await h.bookOrFail(alice, course._id));
        await new Promise((resolve) => setTimeout(resolve, 5)); // distinct createdAt
      }
      await h.bookOrFail(bob, first._id);
      await h
        .request()
        .post(`/api/bookings/${ids[0] ?? ''}/cancel`)
        .set(bearer(alice))
        .expect(200);

      const all = await h.request().get('/api/bookings/me').set(bearer(alice));
      const data = envelopeData<{ items: BookingDto[]; total: number }>(all.body);
      expect(data.total).toBe(3);
      expect(data.items.map((item) => item.id)).toEqual([...ids].reverse());

      const cancelled = await h
        .request()
        .get('/api/bookings/me?status=cancelled')
        .set(bearer(alice));
      expect(envelopeData<{ items: BookingDto[] }>(cancelled.body).items).toHaveLength(1);

      const page = await h.request().get('/api/bookings/me?limit=2&page=2').set(bearer(alice));
      expect(envelopeData<{ items: BookingDto[] }>(page.body).items).toHaveLength(1);
    });

    it("hides another user's booking behind a 404 (not 403) for read and cancel", async () => {
      const [alice, mallory] = [await h.createUser(), await h.createUser()];
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(alice, course._id);

      const read = await h.request().get(`/api/bookings/${bookingId}`).set(bearer(mallory));
      const cancel = await h
        .request()
        .post(`/api/bookings/${bookingId}/cancel`)
        .set(bearer(mallory));

      for (const response of [read, cancel]) {
        expect(response.status).toBe(404);
        expect(errorCode(response.body)).toBe(ERROR_CODE.NOT_FOUND);
      }
      // …and the 404 is identical to a booking that does not exist.
      const missing = await h
        .request()
        .get('/api/bookings/64b64b64b64b64b64b64b64b')
        .set(bearer(mallory));
      expect(missing.body).toEqual(read.body);
      // Nothing changed for the owner.
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(9);
    });

    it('lets the owner and an admin read a booking', async () => {
      const [alice, admin] = [await h.createUser(), await h.createUser({ role: ROLE.ADMIN })];
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(alice, course._id);

      await h.request().get(`/api/bookings/${bookingId}`).set(bearer(alice)).expect(200);
      await h.request().get(`/api/bookings/${bookingId}`).set(bearer(admin)).expect(200);
    });
  });

  describe('cancelling', () => {
    it('releases the seat', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 3 });
      const bookingId = await h.bookOrFail(user, course._id);

      const response = await h
        .request()
        .post(`/api/bookings/${bookingId}/cancel`)
        .set(bearer(user));

      expect(response.status).toBe(200);
      const booking = envelopeData<BookingDto>(response.body);
      expect(booking.status).toBe(BOOKING_STATUS.CANCELLED);
      expect(booking.statusHistory.map((entry) => entry.to)).toEqual([
        BOOKING_STATUS.PENDING,
        BOOKING_STATUS.CANCELLED,
      ]);
      expect((await h.getBooking(bookingId)).isActive).toBe(false);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(3);
    });

    it('releases the seat only once, however often it is cancelled', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 3 });
      await h.bookOrFail(await h.createUser(), course._id); // someone else holds a seat
      const bookingId = await h.bookOrFail(user, course._id);

      const sequential = await h
        .request()
        .post(`/api/bookings/${bookingId}/cancel`)
        .set(bearer(user));
      const second = await h.request().post(`/api/bookings/${bookingId}/cancel`).set(bearer(user));
      expect(sequential.status).toBe(200);
      expect(second.status).toBe(409);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(2);

      // And in parallel, on a fresh booking.
      const again = await h.bookOrFail(user, course._id);
      const parallel = await Promise.all(
        Array.from({ length: 5 }, () =>
          h.request().post(`/api/bookings/${again}/cancel`).set(bearer(user)),
        ),
      );
      expect(parallel.filter((response) => response.status === 200)).toHaveLength(1);
      expect(parallel.filter((response) => response.status === 409)).toHaveLength(4);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(2);
      await expectSeatInvariant(course._id.toString());
    });

    it('refuses to cancel a confirmed booking', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);
      await BookingModel.updateOne({ _id: bookingId }, { status: BOOKING_STATUS.CONFIRMED });

      const response = await h
        .request()
        .post(`/api/bookings/${bookingId}/cancel`)
        .set(bearer(user));

      expect(response.status).toBe(409);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(9);
    });
  });

  describe('the expiry job', () => {
    it('leaves a hold alone until the grace period after expiresAt has passed', async () => {
      const user = await h.createUser();
      const course = await h.createCourse();
      const bookingId = await h.bookOrFail(user, course._id);

      h.clock.advanceMinutes(15); // hold over, still inside the 60 s grace
      const early = await h.services.bookingService.expireOverdueBookings();
      expect(early.expired).toBe(0);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);

      h.clock.advanceMinutes(2);
      const late = await h.services.bookingService.expireOverdueBookings();
      expect(late.expired).toBe(1);
    });

    it('expires an unpaid booking and releases its seat once', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const bookingId = await h.bookOrFail(user, course._id);
      h.clock.advanceMinutes(20);

      const first = await h.services.bookingService.expireOverdueBookings();
      const second = await h.services.bookingService.expireOverdueBookings();

      expect(first).toMatchObject({ checked: 1, expired: 1, settled: 0 });
      expect(second.expired).toBe(0);
      const booking = await h.getBooking(bookingId);
      expect(booking.status).toBe(BOOKING_STATUS.EXPIRED);
      expect(booking.isActive).toBe(false);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(2);
    });

    it('is harmless when several sweeps run at the same time', async () => {
      const course = await h.createCourse({ capacity: 6 });
      for (let i = 0; i < 4; i += 1) await h.bookOrFail(await h.createUser(), course._id);
      h.clock.advanceMinutes(20);

      const runs = await Promise.all(
        Array.from({ length: 4 }, () => h.services.bookingService.expireOverdueBookings()),
      );

      expect(runs.reduce((sum, run) => sum + run.expired, 0)).toBe(4);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(6);
      await expectSeatInvariant(course._id.toString());
    });

    it('confirms instead of expiring when the gateway shows a captured payment', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const bookingId = await h.bookOrFail(user, course._id);
      const orderId = await h.createOrder(user, bookingId);
      h.gateway.simulatePayment({ orderId }); // paid, but verify and the webhook never arrived
      h.clock.advanceMinutes(20);

      const result = await h.services.bookingService.expireOverdueBookings();

      expect(result).toMatchObject({ checked: 1, expired: 0, settled: 1 });
      expect(h.gateway.calls.fetchOrderPayments).toBeGreaterThan(0);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
      expect((await h.getCourse(course._id)).seatsAvailable).toBe(1);
    });

    it('expires a booking whose order has no payment', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const bookingId = await h.bookOrFail(user, course._id);
      await h.createOrder(user, bookingId);
      h.clock.advanceMinutes(20);

      const result = await h.services.bookingService.expireOverdueBookings();

      expect(result.expired).toBe(1);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.EXPIRED);
    });

    it('leaves a booking pending when the gateway cannot be asked, so a paid one is never expired by mistake', async () => {
      const user = await h.createUser();
      const course = await h.createCourse({ capacity: 2 });
      const bookingId = await h.bookOrFail(user, course._id);
      const orderId = await h.createOrder(user, bookingId);
      h.gateway.simulatePayment({ orderId });
      h.clock.advanceMinutes(20);

      h.gateway.failNextCall('fetchOrderPayments');
      const outage = await h.services.bookingService.expireOverdueBookings();
      expect(outage).toMatchObject({ expired: 0, skipped: 1 });
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.PENDING);

      const recovered = await h.services.bookingService.expireOverdueBookings();
      expect(recovered.settled).toBe(1);
      expect((await h.getBooking(bookingId)).status).toBe(BOOKING_STATUS.CONFIRMED);
    });
  });

  describe('admin capacity edits', () => {
    async function setCapacity(courseId: string, capacity: number) {
      const admin = await h.createUser({ role: ROLE.ADMIN });
      return h
        .request()
        .patch(`/api/admin/courses/${courseId}`)
        .set(bearer(admin))
        .send({ capacity });
    }

    it('refuses a capacity below the seats already booked', async () => {
      const course = await h.createCourse({ capacity: 5 });
      for (let i = 0; i < 3; i += 1) await h.bookOrFail(await h.createUser(), course._id);

      const response = await setCapacity(course._id.toString(), 2);

      expect(response.status).toBe(409);
      expect(errorCode(response.body)).toBe(ERROR_CODE.CONFLICT);
      expect(JSON.stringify(response.body)).toContain('3');
      const unchanged = await h.getCourse(course._id);
      expect(unchanged).toMatchObject({ capacity: 5, seatsAvailable: 2 });
    });

    it('accepts exactly the booked seat count and moves seatsAvailable with the capacity', async () => {
      const course = await h.createCourse({ capacity: 5 });
      for (let i = 0; i < 3; i += 1) await h.bookOrFail(await h.createUser(), course._id);

      const shrunk = await setCapacity(course._id.toString(), 3);
      expect(shrunk.status).toBe(200);
      expect(await h.getCourse(course._id)).toMatchObject({ capacity: 3, seatsAvailable: 0 });

      const grown = await setCapacity(course._id.toString(), 10);
      expect(grown.status).toBe(200);
      expect(await h.getCourse(course._id)).toMatchObject({ capacity: 10, seatsAvailable: 7 });
      await expectSeatInvariant(course._id.toString());
    });

    it('keeps the invariant when bookings race a capacity cut', async () => {
      const course = await h.createCourse({ capacity: 6 });
      const users = await Promise.all(Array.from({ length: 6 }, () => h.createUser()));

      const [, ...bookings] = await Promise.all([
        setCapacity(course._id.toString(), 3),
        ...users.map((user) => h.book(user, course._id)),
      ]);

      const stored = await h.getCourse(course._id);
      expect(stored.seatsAvailable).toBeGreaterThanOrEqual(0);
      await expectSeatInvariant(course._id.toString());
      expect(bookings.filter((response) => response.status === 201)).toHaveLength(
        (stored.capacity ?? 0) - (stored.seatsAvailable ?? 0),
      );
    });
  });

  describe('deleting a course', () => {
    it('is refused once the course has had a booking, and allowed before', async () => {
      const admin = await h.createUser({ role: ROLE.ADMIN });
      const used = await h.createCourse();
      const unused = await h.createCourse();
      const user = await h.createUser();
      const bookingId = await h.bookOrFail(user, used._id);
      await h.request().post(`/api/bookings/${bookingId}/cancel`).set(bearer(user)).expect(200);

      const refused = await h
        .request()
        .delete(`/api/admin/courses/${used._id.toString()}`)
        .set(bearer(admin));
      expect(refused.status).toBe(409);
      expect(await CourseModel.exists({ _id: used._id })).not.toBeNull();

      await h
        .request()
        .delete(`/api/admin/courses/${unused._id.toString()}`)
        .set(bearer(admin))
        .expect(200);
      expect(await CourseModel.exists({ _id: unused._id })).toBeNull();
    });
  });
});
