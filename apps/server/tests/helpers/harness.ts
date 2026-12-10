import {
  BOOKING_STATUS,
  COURSE_STATUS,
  COURSE_TYPE,
  CURRENCY,
  ROLE,
  type Role,
  type VerifyPaymentInput,
} from '@app/shared';
import bcrypt from 'bcrypt';
import type { Express } from 'express';
import { Types } from 'mongoose';
import { pino } from 'pino';
import supertest from 'supertest';
import { createApp } from '../../src/app';
import type { Services } from '../../src/container';
import { parseConfig, type AppConfig } from '../../src/config/env';
import { BookingModel, type BookingDocumentLean } from '../../src/modules/bookings/booking.model';
import { CourseModel, type CourseDocumentLean } from '../../src/modules/courses/course.model';
import { FakeGateway } from '../../src/modules/payments/gateway/fake.gateway';
import { UserModel } from '../../src/modules/users/user.model';
import { addDays, addMinutes } from '../../src/utils/clock';
import { hmacSha256Hex } from '../../src/utils/crypto';

export const TEST_PASSWORD = 'Passw0rd!';
export const RAZORPAY_KEY_SECRET = 'test_key_secret_for_signing_0000';
export const RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_for_signing_00';
/** "Now" for every test; courses start after it unless a test says otherwise. */
export const START_OF_TIME = new Date('2031-06-01T10:00:00.000Z');
const TEST_BCRYPT_ROUNDS = 4;
const DEFAULT_PRICE_PAISE = 49_900;

const TEST_ENV = {
  NODE_ENV: 'test',
  CLIENT_ORIGIN: 'http://localhost:5173',
  MONGODB_URI: 'mongodb://localhost:27017/unused',
  JWT_ACCESS_SECRET: 'test_jwt_secret_that_is_at_least_32_chars',
  BCRYPT_ROUNDS: String(TEST_BCRYPT_ROUNDS),
  RAZORPAY_KEY_ID: 'rzp_test_unit',
  RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET,
  BOOKING_HOLD_MINUTES: '15',
  BOOKING_EXPIRY_GRACE_SECONDS: '60',
  MAX_PAYMENT_ATTEMPTS: '3',
};

export interface TestUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Access token signed by the app under test. */
  token: string;
}

export interface TestClock {
  (): Date;
  set(date: Date): void;
  advanceMinutes(minutes: number): void;
}

function createTestClock(): TestClock {
  let current = START_OF_TIME;
  const clock = (() => current) as TestClock;
  clock.set = (date) => {
    current = date;
  };
  clock.advanceMinutes = (minutes) => {
    current = addMinutes(current, minutes);
  };
  return clock;
}

export interface WebhookInput {
  event: string;
  orderId?: string;
  paymentId?: string;
  refundId?: string;
  /** Defaults to a fresh id; reuse one to redeliver the same event. */
  eventId?: string;
  signature?: string;
}

export interface Harness {
  app: Express;
  services: Services;
  config: AppConfig;
  gateway: FakeGateway;
  clock: TestClock;
  request: () => ReturnType<typeof supertest>;
  createUser: (overrides?: Partial<Pick<TestUser, 'name' | 'email' | 'role'>>) => Promise<TestUser>;
  createCourse: (overrides?: Partial<CourseSeed>) => Promise<CourseDocumentLean>;
  /** `POST /bookings` as this user. */
  book: (user: TestUser, courseId: string | Types.ObjectId) => supertest.Test;
  /** Books via the API and returns the pending booking's id. */
  bookOrFail: (user: TestUser, courseId: string | Types.ObjectId) => Promise<string>;
  /** `POST /payments/orders` as this user; returns the order id. */
  createOrder: (user: TestUser, bookingId: string) => Promise<string>;
  /** A fresh user with a pending booking on a fresh course and a Razorpay order for it. */
  bookWithOrder: (course?: Partial<CourseSeed>) => Promise<BookedOrder>;
  /** Signs the user in again, for tests that move the clock past the access token's life. */
  renewToken: (user: TestUser) => void;
  verifyBody: (orderId: string, paymentId: string) => VerifyPaymentInput;
  postWebhook: (input: WebhookInput) => supertest.Test;
  getBooking: (bookingId: string) => Promise<BookingDocumentLean>;
  getCourse: (courseId: string | Types.ObjectId) => Promise<CourseDocumentLean>;
}

export interface BookedOrder {
  user: TestUser;
  course: CourseDocumentLean;
  bookingId: string;
  orderId: string;
}

type CourseSeed = Omit<CourseDocumentLean, '_id' | 'createdAt' | 'updatedAt' | 'slug'> & {
  slug?: string;
};

let counter = 0;
const nextCounter = () => (counter += 1);

export function bearer(user: TestUser): Record<string, string> {
  return { Authorization: `Bearer ${user.token}` };
}

export function createHarness(env: Record<string, string> = {}): Harness {
  const config = parseConfig({ ...TEST_ENV, ...env });
  const gateway = new FakeGateway();
  const clock = createTestClock();
  const { app, services } = createApp({
    config,
    clock,
    gateway,
    logger: pino({ level: 'silent' }),
  });
  const request = () => supertest(app);
  const passwordHash = bcrypt.hashSync(TEST_PASSWORD, TEST_BCRYPT_ROUNDS);

  const harness: Harness = {
    app,
    services,
    config,
    gateway,
    clock,
    request,

    async createUser(overrides = {}) {
      const n = nextCounter();
      const role = overrides.role ?? ROLE.USER;
      const user = await UserModel.create({
        name: overrides.name ?? `Test User ${n}`,
        email: overrides.email ?? `user${n}@example.com`,
        passwordHash,
        role,
      });
      return {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role,
        token: services.tokenService.signAccessToken({ userId: user._id.toString(), role }),
      };
    },

    async createCourse(overrides = {}) {
      const n = nextCounter();
      // A live workshop unless the test says otherwise: most tests are about seats.
      const capacity = overrides.capacity ?? 10;
      const course = await CourseModel.create({
        title: `Course ${n}`,
        slug: `course-${n}`,
        description: 'A course used by the automated tests.',
        type: COURSE_TYPE.WORKSHOP,
        price: DEFAULT_PRICE_PAISE,
        currency: CURRENCY.INR,
        startDate: addDays(START_OF_TIME, 30),
        endDate: null,
        location: 'Online',
        instructor: 'Test Instructor',
        thumbnailUrl: null,
        videoUrl: null,
        capacity,
        seatsAvailable: capacity,
        enrolledCount: 0,
        status: COURSE_STATUS.PUBLISHED,
        createdBy: new Types.ObjectId(),
        ...overrides,
      });
      return course.toObject();
    },

    book: (user, courseId) =>
      request().post('/api/bookings').set(bearer(user)).send({ courseId: courseId.toString() }),

    async bookOrFail(user, courseId) {
      const response = await harness.book(user, courseId);
      if (response.status !== 201 && response.status !== 200) {
        throw new Error(`Booking failed: ${response.status} ${JSON.stringify(response.body)}`);
      }
      return (response.body as { data: { id: string } }).data.id;
    },

    async createOrder(user, bookingId) {
      const response = await request().post('/api/payments/orders').set(bearer(user)).send({
        bookingId,
      });
      if (response.status !== 200) {
        throw new Error(`Order failed: ${response.status} ${JSON.stringify(response.body)}`);
      }
      return (response.body as { data: { orderId: string } }).data.orderId;
    },

    async bookWithOrder(courseOverrides = {}) {
      const user = await harness.createUser();
      const course = await harness.createCourse(courseOverrides);
      const bookingId = await harness.bookOrFail(user, course._id);
      const orderId = await harness.createOrder(user, bookingId);
      return { user, course, bookingId, orderId };
    },

    renewToken(user) {
      user.token = services.tokenService.signAccessToken({ userId: user.id, role: user.role });
    },

    verifyBody(orderId, paymentId) {
      return {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: hmacSha256Hex(`${orderId}|${paymentId}`, RAZORPAY_KEY_SECRET),
      };
    },

    postWebhook(input) {
      const isRefund = input.event.startsWith('refund.');
      const failed = input.event === 'payment.failed';
      const payload = isRefund
        ? {
            refund: {
              entity: {
                id: input.refundId ?? 'rfnd_Test000001',
                payment_id: input.paymentId,
                status: input.event === 'refund.processed' ? 'processed' : 'failed',
              },
            },
          }
        : {
            payment: {
              entity: {
                id: input.paymentId,
                order_id: input.orderId,
                method: 'card',
                ...(failed
                  ? { error_code: 'BAD_REQUEST_ERROR', error_description: 'Payment failed' }
                  : {}),
              },
            },
          };
      // The signature covers these exact bytes, so they are sent as one string.
      const rawBody = JSON.stringify({ entity: 'event', event: input.event, payload });
      return request()
        .post('/api/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-event-id', input.eventId ?? `evt_${nextCounter()}`)
        .set(
          'x-razorpay-signature',
          input.signature ?? hmacSha256Hex(rawBody, RAZORPAY_WEBHOOK_SECRET),
        )
        .send(rawBody);
    },

    async getBooking(bookingId) {
      const booking = await BookingModel.findById(bookingId).lean();
      if (!booking) throw new Error(`Booking ${bookingId} not found`);
      return booking;
    },

    async getCourse(courseId) {
      const course = await CourseModel.findById(courseId).lean();
      if (!course) throw new Error(`Course ${courseId.toString()} not found`);
      return course;
    },
  };
  return harness;
}

/** Confirmed + pending bookings of a course: what the seat counter must equal capacity minus. */
export function countSeatHolding(courseId: Types.ObjectId): Promise<number> {
  return BookingModel.countDocuments({
    course: courseId,
    status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
  });
}

// The type parameter is the point: supertest bodies are untyped, so each test states its shape.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function envelopeData<T>(body: unknown): T {
  return (body as { data: T }).data;
}

export function errorCode(body: unknown): string {
  return (body as { error: { code: string } }).error.code;
}

/** The `X-Razorpay-Signature` Razorpay would send for exactly these body bytes. */
export function signWebhookBody(rawBody: string): string {
  return hmacSha256Hex(rawBody, RAZORPAY_WEBHOOK_SECRET);
}
