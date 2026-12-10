import {
  BOOKING_STATUS,
  COURSE_STATUS,
  CURRENCY,
  isRecordedType,
  isSeatHoldingStatus,
  PAYMENT_STATUS,
  ROLE,
  type BookingStatus,
  type AdminCourseDto,
  type BookingStatusChangeDto,
  type Currency,
  type PaymentStatus,
  type PaymentVerifiedVia,
  type Role,
} from '@app/shared';
import { MOCK_CONFIG } from './config';
import { objectId, razorpayStyleId, slugify } from './ids';

/*
 * The mock database. It mirrors the server's seed data (section 10) and is saved to
 * localStorage, so bookings and sessions survive a page reload like real data would.
 */

export interface MockUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Mock only: kept in plain text. The real server stores a bcrypt hash. */
  password: string;
  createdAt: string;
}

/** Stored with its video link; the public DTO leaves the link out (see dto.ts). */
export interface MockCourse extends AdminCourseDto {
  createdBy: string;
}

export interface MockBooking {
  id: string;
  userId: string;
  courseId: string;
  status: BookingStatus;
  amount: number;
  currency: Currency;
  expiresAt: string;
  razorpayOrderId: string | null;
  paymentAttempts: number;
  confirmedAt: string | null;
  cancelledAt: string | null;
  statusHistory: BookingStatusChangeDto[];
  createdAt: string;
  updatedAt: string;
}

export interface MockPayment {
  id: string;
  bookingId: string;
  userId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amount: number;
  currency: Currency;
  status: PaymentStatus;
  method: string | null;
  errorCode: string | null;
  errorDescription: string | null;
  verifiedVia: PaymentVerifiedVia | null;
  refundId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MockSession {
  token: string;
  userId: string;
  expiresAt: string;
  revokedAt: string | null;
  replacedBy: string | null;
}

/** A captured payment whose webhook has not been "delivered" yet. */
export interface PendingWebhook {
  orderId: string;
  paymentId: string;
  deliverAt: string;
}

export interface MockDb {
  users: MockUser[];
  courses: MockCourse[];
  bookings: MockBooking[];
  payments: MockPayment[];
  sessions: MockSession[];
  pendingWebhooks: PendingWebhook[];
  /** Plays the browser's httpOnly cookie: client code never reads it. */
  cookieJar: { refreshToken: string | null };
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const HOUR = 60 * MINUTE;

/** `offsetMs` from now; whole-day offsets land on `hour` o'clock local time. */
function at(offsetMs: number, hour = 10): string {
  const date = new Date(Date.now() + offsetMs);
  if (Math.abs(offsetMs) >= DAY) date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function hoursAfter(iso: string, hours: number): string {
  return new Date(Date.parse(iso) + hours * HOUR).toISOString();
}

/** Open sample films standing in for the recorded lessons (same as the server seed). */
const SAMPLE_VIDEOS = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample';

function seed(): MockDb {
  const now = new Date().toISOString();
  const admin: MockUser = {
    id: objectId(),
    name: 'Admin',
    email: 'admin@example.com',
    role: ROLE.ADMIN,
    password: 'Admin@123',
    createdAt: now,
  };
  const alice: MockUser = {
    id: objectId(),
    name: 'Alice Sharma',
    email: 'alice@example.com',
    role: ROLE.USER,
    password: 'User@123',
    createdAt: now,
  };
  const bob: MockUser = {
    id: objectId(),
    name: 'Bob Mathew',
    email: 'bob@example.com',
    role: ROLE.USER,
    password: 'User@123',
    createdAt: now,
  };

  /** A recorded course keeps only its video; a workshop its schedule, place and seats. */
  const course = (
    input: Pick<MockCourse, 'title' | 'description' | 'type' | 'price' | 'instructor' | 'status'> &
      Partial<
        Pick<
          MockCourse,
          'startDate' | 'endDate' | 'location' | 'capacity' | 'thumbnailUrl' | 'videoUrl'
        >
      >,
  ): MockCourse => {
    const recorded = isRecordedType(input.type);
    return {
      id: objectId(),
      slug: slugify(input.title),
      currency: CURRENCY.INR,
      thumbnailUrl: null,
      createdBy: admin.id,
      createdAt: now,
      updatedAt: now,
      ...input,
      startDate: recorded ? null : (input.startDate ?? null),
      endDate: recorded ? null : (input.endDate ?? null),
      location: recorded ? null : (input.location ?? null),
      capacity: recorded ? null : (input.capacity ?? null),
      // Set from the seeded bookings below.
      seatsAvailable: recorded ? null : (input.capacity ?? null),
      enrolledCount: 0,
      videoUrl: recorded ? (input.videoUrl ?? null) : null,
    };
  };

  const react = course({
    title: 'React 19 in Practice',
    description:
      'A hands-on course on modern React: Server Components concepts, Actions, the use() hook, transitions and data fetching with TanStack Query.\n\nYou build a small production-style app over four recorded modules, at your own pace.',
    type: 'course',
    price: 499_900,
    instructor: 'Priya Raman',
    status: COURSE_STATUS.PUBLISHED,
    videoUrl: `${SAMPLE_VIDEOS}/BigBuckBunny.mp4`,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-react/800/450',
  });
  const security = course({
    title: 'Node.js API Security Workshop',
    description:
      'One intensive day on securing Express APIs: authentication, rate limiting, input validation, secrets and the OWASP API Top 10, with exercises.',
    type: 'workshop',
    price: 249_900,
    startDate: at(7 * DAY, 9),
    endDate: hoursAfter(at(7 * DAY, 9), 8),
    location: 'Bengaluru, Koramangala',
    instructor: 'Arjun Menon',
    capacity: 20,
    status: COURSE_STATUS.PUBLISHED,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-security/800/450',
  });
  const dataViz = course({
    title: 'Data Visualization with D3',
    description:
      'Learn to turn data into clear, accessible charts with D3 and SVG: scales, axes, transitions and interaction.',
    type: 'course',
    price: 349_900,
    instructor: 'Meera Iyer',
    status: COURSE_STATUS.PUBLISHED,
    videoUrl: `${SAMPLE_VIDEOS}/ElephantsDream.mp4`,
  });
  const lastSeat = course({
    title: 'System Design Masterclass (1 seat)',
    description:
      'A one-to-one design review session. It has exactly one seat, which makes it handy for showing what happens when two people race for the last seat.',
    type: 'workshop',
    price: 199_900,
    startDate: at(10 * DAY, 16),
    location: 'Online (Zoom)',
    instructor: 'Kiran Rao',
    capacity: 1,
    status: COURSE_STATUS.PUBLISHED,
  });
  const soldOut = course({
    title: 'UX Writing Bootcamp',
    description:
      'Write interface copy that helps people get things done: microcopy, error messages, onboarding and voice.',
    type: 'workshop',
    price: 149_900,
    startDate: at(5 * DAY, 11),
    location: 'Mumbai, Lower Parel',
    instructor: 'Sana Kapoor',
    capacity: 1,
    status: COURSE_STATUS.PUBLISHED,
    thumbnailUrl: 'https://picsum.photos/seed/flumex-ux/800/450',
  });
  const draft = course({
    title: 'Intro to Machine Learning',
    description:
      'Regression, classification and model evaluation with scikit-learn. Still being prepared.',
    type: 'course',
    price: 599_900,
    instructor: 'Dev Patel',
    status: COURSE_STATUS.DRAFT,
    videoUrl: `${SAMPLE_VIDEOS}/ForBiggerBlazes.mp4`,
  });
  const unpublished = course({
    title: 'Advanced TypeScript Patterns',
    description:
      'Generics, conditional and mapped types, and type-safe API layers. Temporarily unpublished while the lessons are re-recorded.',
    type: 'course',
    price: 399_900,
    instructor: 'Rahul Nair',
    status: COURSE_STATUS.UNPUBLISHED,
    videoUrl: `${SAMPLE_VIDEOS}/Sintel.mp4`,
  });
  const past = course({
    title: 'Git & GitHub Essentials',
    description:
      'Branching, rebasing, pull requests and code review workflows. This session has already taken place.',
    type: 'workshop',
    price: 99_900,
    startDate: at(-3 * DAY),
    location: 'Chennai, T. Nagar',
    instructor: 'Lakshmi Sundar',
    capacity: 15,
    status: COURSE_STATUS.PUBLISHED,
  });

  const history = (
    entries: [
      BookingStatus | null,
      BookingStatus,
      string,
      BookingStatusChangeDto['source'],
      string,
    ][],
  ) => entries.map(([from, to, reason, source, when]) => ({ from, to, reason, source, at: when }));

  const created = at(-2 * DAY);
  const aliceOrder = razorpayStyleId('order');
  const bookings: MockBooking[] = [
    {
      // Alice: confirmed, holds the only seat of the sold-out workshop.
      id: objectId(),
      userId: alice.id,
      courseId: soldOut.id,
      status: BOOKING_STATUS.CONFIRMED,
      amount: soldOut.price,
      currency: CURRENCY.INR,
      expiresAt: at(-2 * DAY + 15 * MINUTE),
      razorpayOrderId: aliceOrder,
      paymentAttempts: 0,
      confirmedAt: at(-2 * DAY + 3 * MINUTE),
      cancelledAt: null,
      statusHistory: history([
        [null, 'pending', 'Seat reserved', 'user', created],
        ['pending', 'confirmed', 'Payment captured', 'checkout', at(-2 * DAY + 3 * MINUTE)],
      ]),
      createdAt: created,
      updatedAt: at(-2 * DAY + 3 * MINUTE),
    },
    {
      // Alice: bought the recorded React 19 course, so she can watch it.
      id: objectId(),
      userId: alice.id,
      courseId: react.id,
      status: BOOKING_STATUS.CONFIRMED,
      amount: react.price,
      currency: CURRENCY.INR,
      expiresAt: at(-4 * DAY + 15 * MINUTE),
      razorpayOrderId: razorpayStyleId('order'),
      paymentAttempts: 0,
      confirmedAt: at(-4 * DAY + 2 * MINUTE),
      cancelledAt: null,
      statusHistory: history([
        [null, 'pending', 'Seat reserved', 'user', at(-4 * DAY)],
        ['pending', 'confirmed', 'Payment captured', 'checkout', at(-4 * DAY + 2 * MINUTE)],
      ]),
      createdAt: at(-4 * DAY),
      updatedAt: at(-4 * DAY + 2 * MINUTE),
    },
    {
      // Bob: pending on React 19, held for a few more minutes while he pays.
      id: objectId(),
      userId: bob.id,
      courseId: react.id,
      status: BOOKING_STATUS.PENDING,
      amount: react.price,
      currency: CURRENCY.INR,
      expiresAt: at(12 * MINUTE),
      razorpayOrderId: null,
      paymentAttempts: 0,
      confirmedAt: null,
      cancelledAt: null,
      statusHistory: history([[null, 'pending', 'Seat reserved', 'user', at(-3 * MINUTE)]]),
      createdAt: at(-3 * MINUTE),
      updatedAt: at(-3 * MINUTE),
    },
    {
      // Bob: an earlier hold on the security workshop that expired unpaid.
      id: objectId(),
      userId: bob.id,
      courseId: security.id,
      status: BOOKING_STATUS.EXPIRED,
      amount: security.price,
      currency: CURRENCY.INR,
      expiresAt: at(-DAY + 15 * MINUTE),
      razorpayOrderId: null,
      paymentAttempts: 0,
      confirmedAt: null,
      cancelledAt: null,
      statusHistory: history([
        [null, 'pending', 'Seat reserved', 'user', at(-DAY)],
        [
          'pending',
          'expired',
          'Hold expired without payment',
          'expiry_job',
          at(-DAY + 16 * MINUTE),
        ],
      ]),
      createdAt: at(-DAY),
      updatedAt: at(-DAY + 16 * MINUTE),
    },
    {
      // Alice: cancelled her hold on Data Visualization.
      id: objectId(),
      userId: alice.id,
      courseId: dataViz.id,
      status: BOOKING_STATUS.CANCELLED,
      amount: dataViz.price,
      currency: CURRENCY.INR,
      expiresAt: at(-DAY + 15 * MINUTE),
      razorpayOrderId: null,
      paymentAttempts: 0,
      confirmedAt: null,
      cancelledAt: at(-DAY + 5 * MINUTE),
      statusHistory: history([
        [null, 'pending', 'Seat reserved', 'user', at(-DAY)],
        ['pending', 'cancelled', 'Cancelled by the user', 'user', at(-DAY + 5 * MINUTE)],
      ]),
      createdAt: at(-DAY),
      updatedAt: at(-DAY + 5 * MINUTE),
    },
    {
      // A confirmed booking on the past workshop keeps its seat count consistent (14 of 15).
      id: objectId(),
      userId: alice.id,
      courseId: past.id,
      status: BOOKING_STATUS.CONFIRMED,
      amount: past.price,
      currency: CURRENCY.INR,
      expiresAt: at(-10 * DAY + 15 * MINUTE),
      razorpayOrderId: razorpayStyleId('order'),
      paymentAttempts: 0,
      confirmedAt: at(-10 * DAY + 2 * MINUTE),
      cancelledAt: null,
      statusHistory: history([
        [null, 'pending', 'Seat reserved', 'user', at(-10 * DAY)],
        ['pending', 'confirmed', 'Payment captured', 'webhook', at(-10 * DAY + 2 * MINUTE)],
      ]),
      createdAt: at(-10 * DAY),
      updatedAt: at(-10 * DAY + 2 * MINUTE),
    },
  ];
  const courses = [react, security, dataViz, lastSeat, soldOut, draft, unpublished, past];
  // Counters match the bookings that hold a place, like the server's invariant.
  for (const seeded of courses) {
    const holding = bookings.filter(
      (booking) => booking.courseId === seeded.id && isSeatHoldingStatus(booking.status),
    ).length;
    seeded.enrolledCount = holding;
    if (seeded.capacity !== null) seeded.seatsAvailable = seeded.capacity - holding;
  }

  const payments: MockPayment[] = bookings
    .filter((booking) => booking.status === BOOKING_STATUS.CONFIRMED && booking.razorpayOrderId)
    .map((booking) => ({
      id: objectId(),
      bookingId: booking.id,
      userId: booking.userId,
      razorpayOrderId: booking.razorpayOrderId ?? '',
      razorpayPaymentId: razorpayStyleId('pay'),
      amount: booking.amount,
      currency: booking.currency,
      status: PAYMENT_STATUS.CAPTURED,
      method: 'card',
      errorCode: null,
      errorDescription: null,
      verifiedVia: booking.statusHistory.at(-1)?.source === 'webhook' ? 'webhook' : 'checkout',
      refundId: null,
      createdAt: booking.confirmedAt ?? booking.createdAt,
      updatedAt: booking.confirmedAt ?? booking.createdAt,
    }));

  return {
    users: [admin, alice, bob],
    courses,
    bookings,
    payments,
    sessions: [],
    pendingWebhooks: [],
    cookieJar: { refreshToken: null },
  };
}

function load(): MockDb | null {
  try {
    const raw = localStorage.getItem(MOCK_CONFIG.STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MockDb) : null;
  } catch {
    return null;
  }
}

export const db: MockDb = load() ?? seed();

export function saveDb(): void {
  try {
    localStorage.setItem(MOCK_CONFIG.STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full or blocked (private mode): the mock keeps working in memory.
  }
}

export function resetMockDb(): void {
  localStorage.removeItem(MOCK_CONFIG.STORAGE_KEY);
}
