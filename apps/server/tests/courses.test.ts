import {
  BOOKING_STATUS,
  COURSE_STATUS,
  COURSE_TYPE,
  ERROR_CODE,
  ROLE,
  type AdminCourseDto,
  type CourseDto,
  type CourseVideoDto,
  type Paginated,
} from '@app/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { BookingModel } from '../src/modules/bookings/booking.model';
import { CourseModel } from '../src/modules/courses/course.model';
import { addDays } from '../src/utils/clock';
import { useTestDatabase } from './helpers/database';
import {
  START_OF_TIME,
  bearer,
  createHarness,
  envelopeData,
  errorCode,
  type Harness,
} from './helpers/harness';

useTestDatabase();

const VIDEO_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

/** A published recorded course: no date, place or seat limit. */
const RECORDED = {
  type: COURSE_TYPE.COURSE,
  startDate: null,
  location: null,
  capacity: null,
  seatsAvailable: null,
  videoUrl: VIDEO_URL,
};

describe('course listing order', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  async function titles(query: string): Promise<string[]> {
    const response = await h.request().get(`/api/courses${query}`);
    expect(response.status).toBe(200);
    return envelopeData<Paginated<CourseDto>>(response.body).items.map((course) => course.title);
  }

  it('ranks `enrolled` by learners, across workshops and recorded courses', async () => {
    await h.createCourse({ title: 'Workshop', capacity: 10, seatsAvailable: 6, enrolledCount: 4 });
    await h.createCourse({ title: 'Recorded', ...RECORDED, enrolledCount: 9 });
    await h.createCourse({ title: 'Untouched' });

    expect(await titles('?sort=enrolled')).toEqual(['Recorded', 'Workshop', 'Untouched']);
    expect(await titles('?sort=enrolled&limit=1&page=2')).toEqual(['Workshop']);
  });

  it('ranks `popular` by bookings made in the last 30 days', async () => {
    // Many learners, but all of them long ago.
    const old = await h.createCourse({ title: 'Old favourite', ...RECORDED, enrolledCount: 50 });
    const hot = await h.createCourse({ title: 'New hit', ...RECORDED });
    await h.createCourse({ title: 'Quiet' });
    for (const _ of [1, 2]) await h.bookOrFail(await h.createUser(), hot._id);
    await h.bookOrFail(await h.createUser(), old._id);
    await BookingModel.updateMany(
      { course: old._id },
      { $set: { createdAt: addDays(START_OF_TIME, -60) } },
    );

    expect(await titles('?sort=popular')).toEqual(['New hit', 'Old favourite', 'Quiet']);
  });

  it('keeps recorded courses in "upcoming", and drops past workshops', async () => {
    await h.createCourse({ title: 'Recorded', ...RECORDED });
    await h.createCourse({ title: 'Past workshop', startDate: addDays(START_OF_TIME, -1) });
    await h.createCourse({ title: 'Next workshop' });

    expect(await titles('?upcoming=true')).toEqual(['Recorded', 'Next workshop']);
  });

  it('never shows a schedule, seats or the video link for a recorded course', async () => {
    // Stored before recorded courses existed: it still carries a date and a capacity.
    const course = await h.createCourse({ type: COURSE_TYPE.COURSE, videoUrl: VIDEO_URL });

    const response = await h.request().get(`/api/courses/${course.slug}`);

    expect(envelopeData<CourseDto & { videoUrl?: string }>(response.body)).toMatchObject({
      startDate: null,
      location: null,
      capacity: null,
      seatsAvailable: null,
      enrolledCount: 0,
    });
    expect(envelopeData<Record<string, unknown>>(response.body)).not.toHaveProperty('videoUrl');
  });
});

describe('booking a recorded course', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  it('has no seat limit and counts its learners', async () => {
    const course = await h.createCourse(RECORDED);
    const users = await Promise.all([1, 2, 3].map(() => h.createUser()));

    const bookingIds = await Promise.all(users.map((user) => h.bookOrFail(user, course._id)));

    const stored = await h.getCourse(course._id);
    expect(stored.seatsAvailable).toBeNull();
    expect(stored.enrolledCount).toBe(3);

    const [first] = users;
    if (!first || !bookingIds[0]) throw new Error('No booking');
    await h.request().post(`/api/bookings/${bookingIds[0]}/cancel`).set(bearer(first)).expect(200);
    expect((await h.getCourse(course._id)).enrolledCount).toBe(2);
  });

  it('can be booked whatever its stored date', async () => {
    const course = await h.createCourse({ ...RECORDED, startDate: addDays(START_OF_TIME, -5) });

    const response = await h.book(await h.createUser(), course._id);

    expect(response.status).toBe(201);
  });
});

describe('watching a recorded course', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  const watch = (slug: string) => h.request().get(`/api/courses/${slug}/video`);

  it('needs a login', async () => {
    const course = await h.createCourse(RECORDED);

    expect(errorCode((await watch(course.slug)).body)).toBe(ERROR_CODE.UNAUTHORIZED);
  });

  it('is refused until the course is paid for', async () => {
    const course = await h.createCourse(RECORDED);
    const user = await h.createUser();
    await h.bookOrFail(user, course._id);

    const response = await watch(course.slug).set(bearer(user));

    expect(response.status).toBe(403);
  });

  it('gives a buyer the video, even after the course is unpublished', async () => {
    const course = await h.createCourse(RECORDED);
    const user = await h.createUser();
    const bookingId = await h.bookOrFail(user, course._id);
    await BookingModel.updateOne({ _id: bookingId }, { status: BOOKING_STATUS.CONFIRMED });
    await CourseModel.updateOne({ _id: course._id }, { status: COURSE_STATUS.UNPUBLISHED });

    const response = await watch(course.slug).set(bearer(user));

    expect(response.status).toBe(200);
    expect(envelopeData<CourseVideoDto>(response.body).videoUrl).toBe(VIDEO_URL);
  });

  it('gives an admin the video without buying', async () => {
    const course = await h.createCourse(RECORDED);
    const admin = await h.createUser({ role: ROLE.ADMIN });

    const response = await watch(course.slug).set(bearer(admin));

    expect(response.status).toBe(200);
  });

  it('is a 404 for a workshop', async () => {
    const course = await h.createCourse();
    const admin = await h.createUser({ role: ROLE.ADMIN });

    expect((await watch(course.slug).set(bearer(admin))).status).toBe(404);
  });
});

describe('admin course editing by type', () => {
  let h: Harness;
  beforeEach(() => {
    h = createHarness();
  });

  const BASE = {
    title: 'A new course',
    description: 'Long enough to be a description.',
    price: 10_000,
    instructor: 'Ann Lee',
  };

  it('requires a video for a recorded course and a schedule for a workshop', async () => {
    const admin = await h.createUser({ role: ROLE.ADMIN });

    const recorded = await h
      .request()
      .post('/api/admin/courses')
      .set(bearer(admin))
      .send({ ...BASE, type: 'course' });
    const workshop = await h
      .request()
      .post('/api/admin/courses')
      .set(bearer(admin))
      .send({ ...BASE, type: 'workshop' });

    expect(recorded.status).toBe(400);
    expect(JSON.stringify(recorded.body)).toContain('videoUrl');
    expect(workshop.status).toBe(400);
    expect(JSON.stringify(workshop.body)).toContain('capacity');
  });

  it('creates a recorded course with no schedule and keeps its link for admins', async () => {
    const admin = await h.createUser({ role: ROLE.ADMIN });

    const response = await h
      .request()
      .post('/api/admin/courses')
      .set(bearer(admin))
      .send({ ...BASE, type: 'course', videoUrl: VIDEO_URL, capacity: 5, location: 'Ignored' });

    expect(response.status).toBe(201);
    expect(envelopeData<AdminCourseDto>(response.body)).toMatchObject({
      videoUrl: VIDEO_URL,
      capacity: null,
      location: null,
    });
  });

  it('rejects a video link it cannot play', async () => {
    const admin = await h.createUser({ role: ROLE.ADMIN });

    const response = await h
      .request()
      .post('/api/admin/courses')
      .set(bearer(admin))
      .send({ ...BASE, type: 'course', videoUrl: 'https://example.com/a-page' });

    expect(response.status).toBe(400);
  });

  it('turns a workshop without bookings into a recorded course, but not one with bookings', async () => {
    const admin = await h.createUser({ role: ROLE.ADMIN });
    const empty = await h.createCourse();
    const booked = await h.createCourse();
    await h.bookOrFail(await h.createUser(), booked._id);
    const toRecorded = { type: 'course', videoUrl: VIDEO_URL };

    const changed = await h
      .request()
      .patch(`/api/admin/courses/${empty._id.toString()}`)
      .set(bearer(admin))
      .send(toRecorded);
    const refused = await h
      .request()
      .patch(`/api/admin/courses/${booked._id.toString()}`)
      .set(bearer(admin))
      .send(toRecorded);

    expect(changed.status).toBe(200);
    expect(envelopeData<AdminCourseDto>(changed.body)).toMatchObject({
      type: 'course',
      startDate: null,
      capacity: null,
    });
    expect(errorCode(refused.body)).toBe(ERROR_CODE.CONFLICT);
  });
});
