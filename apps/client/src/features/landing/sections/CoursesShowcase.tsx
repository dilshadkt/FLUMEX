import type { CourseDto } from '@app/shared';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Skeleton } from '@/components/ui/Skeleton';
import { COURSE_TYPE_LABEL } from '@/features/courses/components/CourseTypeBadge';
import { useCourses } from '@/features/courses/hooks';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney, pluralize } from '@/lib/format';
import { AVATARS, pickFor, type ArtName } from '../art';
import type { AvatarId, SlotName } from '../slots';
import { Art } from '../components/Art';
import { Avatar, Photo } from '../components/Photo';
import { SectionHeading } from '../components/SectionHeading';
import { TornHighlight } from '../components/TornHighlight';

/** Pastel card tops, in the order they appear on the grid. */
const TONES = [
  'from-emerald-200/80 via-teal-50',
  'from-lime-200/80 via-lime-50',
  'from-orange-200/80 via-orange-50',
  'from-pink-200/80 via-rose-50',
  'from-indigo-200/80 via-indigo-50',
  'from-fuchsia-200/80 via-purple-50',
];

interface TopicImage {
  pattern: RegExp;
  slot: SlotName;
  art: ArtName;
}

/** First match wins, so the more specific topics come first. */
const TOPIC_IMAGES: TopicImage[] = [
  { pattern: /machine learning|\bai\b|automation/i, slot: 'course-ai', art: 'robot' },
  { pattern: /data|visuali[sz]|analytics|d3/i, slot: 'course-data', art: 'chart' },
  { pattern: /system|architecture|masterclass/i, slot: 'course-systems', art: 'bar-chart' },
  { pattern: /design|ux|ui\b|writing/i, slot: 'course-design', art: 'palette' },
  { pattern: /security|api|node|git|devops|deploy/i, slot: 'course-backend', art: 'bolt' },
  { pattern: /react|typescript|javascript|web|css|html/i, slot: 'course-web', art: 'laptop' },
];

const AVATAR_IDS: readonly AvatarId[] = [1, 2, 3, 4, 5, 6];

function imageForCourse(course: CourseDto): { slot: SlotName; art: ArtName } {
  const match = TOPIC_IMAGES.find(({ pattern }) => pattern.test(course.title));
  if (match) return match;
  return {
    slot: 'course-web',
    art: pickFor(course.slug, ['books', 'bulb', 'brain', 'grad-cap'] as const),
  };
}

function ShowcaseCard({ course, tone }: { course: CourseDto; tone: string }) {
  const isOnline = /online|remote|zoom|virtual/i.test(course.location);
  const image = imageForCourse(course);
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-float ring-1 ring-white transition-transform hover:-translate-y-1">
      <div className={cn('relative h-56 bg-linear-to-b to-white', tone)}>
        <div className="flex gap-2 p-4">
          <span className="rounded-full bg-white/70 px-4 py-2 text-sm text-ink backdrop-blur">
            {COURSE_TYPE_LABEL[course.type]}
          </span>
          <span className="rounded-full bg-white/70 px-4 py-2 text-sm text-ink backdrop-blur">
            {isOnline ? 'Online' : 'In person'}
          </span>
        </div>
        <Photo
          slot={image.slot}
          className="absolute inset-x-0 bottom-0 h-44 w-full object-contain object-bottom transition-transform duration-300 group-hover:scale-105"
          fallback={
            <Art
              name={image.art}
              className="absolute bottom-2 left-1/2 w-36 -translate-x-1/2 drop-shadow-[0_14px_20px_rgba(15,40,80,0.2)] transition-transform duration-300 group-hover:scale-105"
            />
          }
        />
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 pb-5">
        <h3 className="font-display text-2xl leading-snug text-ink">
          {/* The whole card is clickable through this link's stretched hit area. */}
          <Link
            to={`/courses/${course.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {course.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">
          {course.description}
        </p>
        <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink">
          <li className="flex items-center gap-1.5">
            <CalendarDays className="size-4 text-amber-500" aria-hidden="true" />
            {formatDate(course.startDate)}
          </li>
          <li className="flex items-center gap-1.5">
            <Users className="size-4 text-slate-500" aria-hidden="true" />
            {course.seatsAvailable > 0
              ? `${pluralize(course.seatsAvailable, 'seat')} left`
              : 'Sold out'}
          </li>
          <li className="flex min-w-0 items-center gap-1.5">
            <MapPin className="size-4 shrink-0 text-rose-500" aria-hidden="true" />
            <span className="truncate">{course.location}</span>
          </li>
        </ul>
        <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
          <Avatar
            id={pickFor(course.instructor, AVATAR_IDS)}
            fallback={pickFor(course.instructor, AVATARS)}
            className="size-10"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-ink">{course.instructor}</span>
            <span className="block text-xs text-slate-500">Instructor</span>
          </span>
          <span className="relative rounded-full border border-slate-200 px-5 py-2.5 text-sm text-ink shadow-none transition-all group-hover:border-ink group-hover:bg-ink group-hover:text-white group-hover:shadow-cta">
            {formatMoney(course.price, course.currency)}
          </span>
        </div>
      </div>
    </li>
  );
}

function ShowcaseSkeleton() {
  return (
    <>
      {TONES.map((tone) => (
        <li key={tone} className="overflow-hidden rounded-[1.75rem] bg-white shadow-float">
          <Skeleton className="h-56 rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </li>
      ))}
    </>
  );
}

export function CoursesShowcase() {
  const { data, isPending, isError } = useCourses({ page: 1, limit: 6, upcoming: true });

  return (
    <section
      aria-labelledby="courses-title"
      className="bg-linear-to-b from-white via-sky-wash to-sky-soft/70 pt-24 pb-20"
    >
      <SectionHeading
        id="courses-title"
        eyebrow="Our courses"
        title={
          <>
            <TornHighlight variant={1}>Skills That Matter in the</TornHighlight>
            <br />
            Real World
          </>
        }
        description="From beginner to advanced, our courses and workshops help you build job-ready skills through hands-on projects and expert guidance."
        className="px-4"
      />

      <div className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
        {isError ? (
          <p className="text-center text-slate-600">Courses could not be loaded right now.</p>
        ) : (
          <ul
            className="flex flex-wrap justify-center gap-6 *:w-full sm:*:w-[calc(50%-0.75rem)] lg:*:w-[calc(33.333%-1rem)]"
            aria-busy={isPending}
          >
            {isPending ? (
              <ShowcaseSkeleton />
            ) : (
              data.items.map((course, index) => (
                <ShowcaseCard
                  key={course.id}
                  course={course}
                  tone={TONES[index % TONES.length] ?? ''}
                />
              ))
            )}
          </ul>
        )}
        {data?.items.length === 0 ? (
          <p className="text-center text-slate-600">
            New sessions are being scheduled. Check back soon.
          </p>
        ) : null}
      </div>

      <div className="mt-14 text-center">
        <ButtonLink to="/courses" variant="dark" shape="pill">
          Explore all courses
        </ButtonLink>
      </div>
    </section>
  );
}
