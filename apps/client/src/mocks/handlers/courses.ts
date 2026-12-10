import {
  BOOKING_STATUS,
  COURSE_STATUS,
  COURSE_TYPE,
  courseListQuerySchema,
  ERROR_CODE,
  idOrSlugParamsSchema,
  isSeatHoldingStatus,
  ROLE,
  type CourseListQuery,
  type CourseSort,
} from '@app/shared';
import { db, type MockCourse } from '../db';
import { toCourseDto, toCourseVideoDto } from '../dto';
import { MockApiError, ok, paginate, parseInput, readQuery, requireUser, route } from '../http';

/** "Popular" counts the bookings made in this many days, like the server. */
const POPULAR_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function matchesSearch(course: MockCourse, search: string | undefined): boolean {
  if (!search) return true;
  const needle = search.toLowerCase();
  return (
    course.title.toLowerCase().includes(needle) || course.description.toLowerCase().includes(needle)
  );
}

/** Search, type and upcoming filters shared by the public and admin listings. */
export function matchesListQuery(course: MockCourse, query: CourseListQuery, now: number): boolean {
  // Recorded courses can always be started, so "upcoming" only drops past workshops.
  const upcoming =
    course.type !== COURSE_TYPE.WORKSHOP ||
    (course.startDate !== null && Date.parse(course.startDate) > now);
  return (
    matchesSearch(course, query.search) &&
    (!query.type || course.type === query.type) &&
    (!query.upcoming || upcoming)
  );
}

function recentBookings(course: MockCourse, since: number): number {
  return db.bookings.filter(
    (booking) =>
      booking.courseId === course.id &&
      isSeatHoldingStatus(booking.status) &&
      Date.parse(booking.createdAt) >= since,
  ).length;
}

/** Higher ranks come first; mirrors the server's sort. */
function rank(course: MockCourse, sort: CourseSort | undefined, now: number): number {
  if (sort === 'popular') return recentBookings(course, now - POPULAR_WINDOW_MS);
  if (sort === 'enrolled') return course.enrolledCount;
  return 0;
}

/** Recorded courses (no date) sort before any session, as `null` does in MongoDB. */
function startTime(course: MockCourse): number {
  return course.startDate === null ? -Infinity : Date.parse(course.startDate);
}

function compareStart(a: MockCourse, b: MockCourse): number {
  const diff = startTime(a) - startTime(b);
  return Number.isNaN(diff) ? 0 : diff;
}

export const courseHandlers = [
  route('get', '/courses', ({ request }) => {
    const query = parseInput(courseListQuerySchema, readQuery(request));
    const now = Date.now();
    const ranked = query.sort === 'popular' || query.sort === 'enrolled';
    const courses = db.courses
      .filter((course) => course.status === COURSE_STATUS.PUBLISHED)
      .filter((course) => matchesListQuery(course, query, now))
      .sort(
        (a, b) =>
          rank(b, query.sort, now) - rank(a, query.sort, now) ||
          (ranked ? b.enrolledCount - a.enrolledCount : 0) ||
          compareStart(a, b),
      )
      .map(toCourseDto);
    return ok(paginate(courses, query.page, query.limit));
  }),

  // Before `/courses/:idOrSlug` so the more specific path is matched first.
  route('get', '/courses/:idOrSlug/video', ({ request, params }) => {
    const user = requireUser(request);
    const { idOrSlug } = parseInput(idOrSlugParamsSchema, params);
    const course = db.courses.find(
      (candidate) =>
        (candidate.id === idOrSlug || candidate.slug === idOrSlug) &&
        candidate.type !== COURSE_TYPE.WORKSHOP,
    );
    if (!course) throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Course not found');
    if (user.role === ROLE.ADMIN) return ok(toCourseVideoDto(course));

    const enrolled = db.bookings.some(
      (booking) =>
        booking.userId === user.id &&
        booking.courseId === course.id &&
        booking.status === BOOKING_STATUS.CONFIRMED,
    );
    if (enrolled) return ok(toCourseVideoDto(course));
    if (course.status !== COURSE_STATUS.PUBLISHED) {
      throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Course not found');
    }
    throw new MockApiError(ERROR_CODE.FORBIDDEN, 'Buy this course to watch it');
  }),

  route('get', '/courses/:idOrSlug', ({ params }) => {
    const { idOrSlug } = parseInput(idOrSlugParamsSchema, params);
    const course = db.courses.find(
      (candidate) =>
        (candidate.id === idOrSlug || candidate.slug === idOrSlug) &&
        candidate.status === COURSE_STATUS.PUBLISHED,
    );
    if (!course) throw new MockApiError(ERROR_CODE.NOT_FOUND, 'Course not found');
    return ok(toCourseDto(course));
  }),
];
