/**
 * `npm run seed`: demo users, courses and bookings that cover every case (section 10).
 * Idempotent: users are matched by email and courses by slug; a course that already exists
 * is left alone together with its bookings, so running it twice changes nothing.
 */
import { randomBytes } from 'node:crypto';
import {
  BOOKING_STATUS,
  BOOKING_TRANSITION_SOURCE,
  COURSE_STATUS,
  COURSE_TYPE,
  CURRENCY,
  isRecordedType,
  isSeatHoldingStatus,
  PAYMENT_STATUS,
  PAYMENT_VERIFIED_VIA,
  ROLE,
  type BookingStatus,
  type BookingTransitionSource,
  type CourseStatus,
  type CourseType,
  type Role,
} from '@app/shared';
import bcrypt from 'bcrypt';
import type { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { loadConfig } from '../src/config/env';
import { createLogger } from '../src/config/logger';
import { BookingModel, type BookingStatusChange } from '../src/modules/bookings/booking.model';
import { CourseModel } from '../src/modules/courses/course.model';
import { PaymentModel } from '../src/modules/payments/payment.model';
import { UserModel } from '../src/modules/users/user.model';
import { addMinutes } from '../src/utils/clock';
import { slugify } from '../src/utils/text';
import { withTransaction } from '../src/utils/withTransaction';
import { DEMO_VIDEOS } from './demoVideos';

const MINUTE = 1;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const RAZORPAY_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const RAZORPAY_ID_LENGTH = 14;

type UserKey = 'admin' | 'alice' | 'bob';

interface SeedUser {
  key: UserKey;
  name: string;
  email: string;
  password: string;
  role: Role;
}

/** A booking on a seed course. Offsets are minutes relative to the time the seed runs. */
interface SeedBooking {
  user: Exclude<UserKey, 'admin'>;
  createdAt: number;
  /** Each step after the initial `pending`: [status, reason, source, minutes after creation]. */
  steps: [BookingStatus, string, BookingTransitionSource, number][];
}

/**
 * A recorded course (`type: 'course'`) needs no schedule, place or capacity: its video comes
 * from `DEMO_VIDEOS`. A workshop needs all three.
 */
interface SeedCourse {
  title: string;
  description: string;
  type: CourseType;
  price: number;
  /** Workshops: minutes from now; whole days land on `startHour` o'clock UTC. */
  start?: number;
  startHour?: number;
  durationHours?: number;
  location?: string;
  instructor: string;
  capacity?: number;
  status: CourseStatus;
  thumbnailUrl?: string;
  bookings?: SeedBooking[];
}

const USERS: SeedUser[] = [
  {
    key: 'admin',
    name: 'Admin',
    email: 'admin@example.com',
    password: 'Admin@123',
    role: ROLE.ADMIN,
  },
  {
    key: 'alice',
    name: 'Alice Sharma',
    email: 'alice@example.com',
    password: 'User@123',
    role: ROLE.USER,
  },
  {
    key: 'bob',
    name: 'Bob Mathew',
    email: 'bob@example.com',
    password: 'User@123',
    role: ROLE.USER,
  },
];

const COURSES: SeedCourse[] = [
  {
    title: 'React 19 in Practice',
    description:
      'A hands-on course on modern React: Server Components concepts, Actions, the use() hook, transitions and data fetching with TanStack Query.\n\nYou build a small production-style app over four recorded modules, at your own pace.',
    type: COURSE_TYPE.COURSE,
    price: 499_900,
    instructor: 'Priya Raman',
    status: COURSE_STATUS.PUBLISHED,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-react/800/450',
    bookings: [
      // Alice: bought it, so she can watch it.
      {
        user: 'alice',
        createdAt: -4 * DAY,
        steps: [['confirmed', 'Payment captured', BOOKING_TRANSITION_SOURCE.CHECKOUT, 2]],
      },
      // Bob: pending, held for a few more minutes while he pays.
      { user: 'bob', createdAt: -3 * MINUTE, steps: [] },
    ],
  },
  {
    title: 'Node.js API Security Workshop',
    description:
      'One intensive day on securing Express APIs: authentication, rate limiting, input validation, secrets and the OWASP API Top 10, with exercises.',
    type: COURSE_TYPE.WORKSHOP,
    price: 249_900,
    start: 7 * DAY,
    startHour: 9,
    durationHours: 8,
    location: 'Bengaluru, Koramangala',
    instructor: 'Arjun Menon',
    capacity: 20,
    status: COURSE_STATUS.PUBLISHED,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-security/800/450',
    // Bob: an earlier hold that expired unpaid.
    bookings: [
      {
        user: 'bob',
        createdAt: -DAY,
        steps: [
          ['expired', 'Hold expired without payment', BOOKING_TRANSITION_SOURCE.EXPIRY_JOB, 16],
        ],
      },
    ],
  },
  {
    title: 'Data Visualization with D3',
    description:
      'Learn to turn data into clear, accessible charts with D3 and SVG: scales, axes, transitions and interaction.',
    type: COURSE_TYPE.COURSE,
    price: 349_900,
    instructor: 'Meera Iyer',
    status: COURSE_STATUS.PUBLISHED,
    // Alice: cancelled her hold.
    bookings: [
      {
        user: 'alice',
        createdAt: -DAY,
        steps: [['cancelled', 'Cancelled by the user', BOOKING_TRANSITION_SOURCE.USER, 5]],
      },
    ],
  },
  {
    title: 'System Design Masterclass (1 seat)',
    description:
      'A one-to-one design review session. It has exactly one seat, which makes it handy for showing what happens when two people race for the last seat.',
    type: COURSE_TYPE.WORKSHOP,
    price: 199_900,
    start: 10 * DAY,
    startHour: 16,
    location: 'Online (Zoom)',
    instructor: 'Kiran Rao',
    capacity: 1,
    status: COURSE_STATUS.PUBLISHED,
  },
  {
    title: 'UX Writing Bootcamp',
    description:
      'Write interface copy that helps people get things done: microcopy, error messages, onboarding and voice.',
    type: COURSE_TYPE.WORKSHOP,
    price: 149_900,
    start: 5 * DAY,
    startHour: 11,
    location: 'Mumbai, Lower Parel',
    instructor: 'Sana Kapoor',
    capacity: 1,
    status: COURSE_STATUS.PUBLISHED,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-ux/800/450',
    // Alice: confirmed, holds the only seat, so the workshop is sold out.
    bookings: [
      {
        user: 'alice',
        createdAt: -2 * DAY,
        steps: [['confirmed', 'Payment captured', BOOKING_TRANSITION_SOURCE.CHECKOUT, 3]],
      },
    ],
  },
  {
    title: 'Intro to Machine Learning',
    description:
      'Regression, classification and model evaluation with scikit-learn. Still being prepared.',
    type: COURSE_TYPE.COURSE,
    price: 599_900,
    instructor: 'Dev Patel',
    status: COURSE_STATUS.DRAFT,
  },
  {
    title: 'Advanced TypeScript Patterns',
    description:
      'Generics, conditional and mapped types, and type-safe API layers. Temporarily unpublished while the lessons are re-recorded.',
    type: COURSE_TYPE.COURSE,
    price: 399_900,
    instructor: 'Rahul Nair',
    status: COURSE_STATUS.UNPUBLISHED,
  },
  {
    title: 'Git & GitHub Essentials',
    description:
      'Branching, rebasing, pull requests and code review workflows. This session has already taken place.',
    type: COURSE_TYPE.WORKSHOP,
    price: 99_900,
    start: -3 * DAY,
    location: 'Chennai, T. Nagar',
    instructor: 'Lakshmi Sundar',
    capacity: 15,
    status: COURSE_STATUS.PUBLISHED,
    // A confirmed booking on the past workshop (14 of 15 seats left).
    bookings: [
      {
        user: 'alice',
        createdAt: -10 * DAY,
        steps: [['confirmed', 'Payment captured', BOOKING_TRANSITION_SOURCE.WEBHOOK, 2]],
      },
    ],
  },
];

function razorpayStyleId(prefix: 'order' | 'pay'): string {
  const bytes = randomBytes(RAZORPAY_ID_LENGTH);
  const suffix = Array.from(
    bytes,
    (byte) => RAZORPAY_ID_ALPHABET[byte % RAZORPAY_ID_ALPHABET.length],
  );
  return `${prefix}_${suffix.join('')}`;
}

function startDateFor(start: number, startHour: number | undefined, now: Date): Date {
  const date = addMinutes(now, start);
  if (Math.abs(start) >= DAY) date.setUTCHours(startHour ?? 10, 0, 0, 0);
  return date;
}

/** The type-specific fields, with the seat counter matching the seeded bookings. */
function scheduleFor(course: SeedCourse, seatsHeld: number, now: Date) {
  const slug = slugify(course.title);
  if (isRecordedType(course.type)) {
    return {
      startDate: null,
      endDate: null,
      location: null,
      capacity: null,
      seatsAvailable: null,
      videoUrl: DEMO_VIDEOS[slug] ?? null,
    };
  }
  if (course.start === undefined || !course.location || !course.capacity) {
    throw new Error(`Workshop ${slug} needs a start, a location and a capacity`);
  }
  const startDate = startDateFor(course.start, course.startHour, now);
  return {
    startDate,
    endDate: course.durationHours ? addMinutes(startDate, course.durationHours * HOUR) : null,
    location: course.location,
    capacity: course.capacity,
    seatsAvailable: course.capacity - seatsHeld,
    videoUrl: null,
  };
}

function buildHistory(seed: SeedBooking, createdAt: Date): BookingStatusChange[] {
  const history: BookingStatusChange[] = [
    {
      from: null,
      to: BOOKING_STATUS.PENDING,
      at: createdAt,
      reason: 'Seat reserved',
      source: BOOKING_TRANSITION_SOURCE.USER,
    },
  ];
  for (const [to, reason, source, after] of seed.steps) {
    const from = history.at(-1)?.to ?? BOOKING_STATUS.PENDING;
    history.push({ from, to, at: addMinutes(createdAt, after), reason, source });
  }
  return history;
}

async function upsertUsers(bcryptRounds: number): Promise<Record<UserKey, Types.ObjectId>> {
  const ids = {} as Record<UserKey, Types.ObjectId>;
  for (const user of USERS) {
    const passwordHash = await bcrypt.hash(user.password, bcryptRounds);
    const saved = await UserModel.findOneAndUpdate(
      { email: user.email },
      { $setOnInsert: { name: user.name, email: user.email, passwordHash, role: user.role } },
      { upsert: true, returnDocument: 'after' },
    ).lean();
    ids[user.key] = saved._id;
  }
  return ids;
}

/** Inserts a course with its bookings and payments in one transaction, seats consistent. */
async function insertCourse(
  course: SeedCourse,
  users: Record<UserKey, Types.ObjectId>,
  holdMinutes: number,
  now: Date,
): Promise<void> {
  const bookings = course.bookings ?? [];
  const seatsHeld = bookings.filter((booking) => {
    const last = booking.steps.at(-1)?.[0] ?? BOOKING_STATUS.PENDING;
    return isSeatHoldingStatus(last);
  }).length;

  await withTransaction(async (session) => {
    const [created] = await CourseModel.create(
      [
        {
          title: course.title,
          slug: slugify(course.title),
          description: course.description,
          type: course.type,
          price: course.price,
          currency: CURRENCY.INR,
          ...scheduleFor(course, seatsHeld, now),
          enrolledCount: seatsHeld,
          instructor: course.instructor,
          thumbnailUrl: course.thumbnailUrl ?? null,
          status: course.status,
          createdBy: users.admin,
        },
      ],
      { session },
    );
    if (!created) throw new Error(`Could not create ${course.title}`);

    for (const seed of bookings) {
      const createdAt = addMinutes(now, seed.createdAt);
      const history = buildHistory(seed, createdAt);
      const last = history.at(-1);
      if (!last) throw new Error('Seed booking has no history');
      const confirmed = last.to === BOOKING_STATUS.CONFIRMED;
      const orderId = confirmed ? razorpayStyleId('order') : undefined;
      // The pending hold runs from now, so it can still be paid after seeding.
      const expiresAt =
        last.to === BOOKING_STATUS.PENDING
          ? addMinutes(now, holdMinutes)
          : addMinutes(createdAt, holdMinutes);

      const [booking] = await BookingModel.create(
        [
          {
            user: users[seed.user],
            course: created._id,
            status: last.to,
            amount: course.price,
            currency: CURRENCY.INR,
            isActive: isSeatHoldingStatus(last.to),
            expiresAt,
            ...(orderId ? { razorpayOrderId: orderId } : {}),
            paymentAttempts: 0,
            confirmedAt: confirmed ? last.at : null,
            cancelledAt: last.to === BOOKING_STATUS.CANCELLED ? last.at : null,
            statusHistory: history,
            createdAt,
          },
        ],
        { session },
      );
      if (!booking || !orderId) continue;

      await PaymentModel.create(
        [
          {
            booking: booking._id,
            user: users[seed.user],
            razorpayOrderId: orderId,
            razorpayPaymentId: razorpayStyleId('pay'),
            amount: course.price,
            currency: CURRENCY.INR,
            status: PAYMENT_STATUS.CAPTURED,
            method: 'card',
            verifiedVia:
              last.source === BOOKING_TRANSITION_SOURCE.WEBHOOK
                ? PAYMENT_VERIFIED_VIA.WEBHOOK
                : PAYMENT_VERIFIED_VIA.CHECKOUT,
            createdAt: last.at,
          },
        ],
        { session },
      );
    }
  });
}

async function seed(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  await connectDatabase(config.mongoUri, logger);

  try {
    const now = new Date();
    const users = await upsertUsers(config.auth.bcryptRounds);
    logger.info({ users: USERS.map((user) => user.email) }, 'Users ready');

    for (const course of COURSES) {
      const slug = slugify(course.title);
      if (await CourseModel.exists({ slug })) {
        logger.info({ slug }, 'Course already seeded, skipped');
        continue;
      }
      await insertCourse(course, users, config.booking.holdMinutes, now);
      logger.info({ slug, bookings: course.bookings?.length ?? 0 }, 'Course seeded');
    }
    logger.info('Seed complete');
  } finally {
    await disconnectDatabase();
  }
}

seed().catch((error: unknown) => {
  process.stderr.write(
    `Seed failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exit(1);
});
