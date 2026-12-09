import {
  COURSE_STATUS,
  courseListQuerySchema,
  ERROR_CODE,
  idOrSlugParamsSchema,
} from '@app/shared';
import { db, type MockCourse } from '../db';
import { toCourseDto } from '../dto';
import { MockApiError, ok, paginate, parseInput, readQuery, route } from '../http';

export function matchesSearch(course: MockCourse, search: string | undefined): boolean {
  if (!search) return true;
  const needle = search.toLowerCase();
  return (
    course.title.toLowerCase().includes(needle) || course.description.toLowerCase().includes(needle)
  );
}

export const courseHandlers = [
  route('get', '/courses', ({ request }) => {
    const query = parseInput(courseListQuerySchema, readQuery(request));
    const now = Date.now();
    const courses = db.courses
      .filter((course) => course.status === COURSE_STATUS.PUBLISHED)
      .filter((course) => matchesSearch(course, query.search))
      .filter((course) => !query.type || course.type === query.type)
      .filter((course) => !query.upcoming || Date.parse(course.startDate) > now)
      .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))
      .map(toCourseDto);
    return ok(paginate(courses, query.page, query.limit));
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
