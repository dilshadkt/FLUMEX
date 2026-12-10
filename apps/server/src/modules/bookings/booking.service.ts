import {
  BOOKING_STATUS,
  BOOKING_TRANSITION_SOURCE,
  COURSE_STATUS,
  COURSE_TYPE,
  PAYMENT_VERIFIED_VIA,
  ERROR_CODE,
  ROLE,
  type AdminBookingDto,
  type AdminBookingsQuery,
  type BookingDto,
  type MyBookingsQuery,
  type Paginated,
} from '@app/shared';
import type { ClientSession, QueryFilter, Types } from 'mongoose';
import type { AppConfig } from '../../config/env';
import type { Logger } from '../../config/logger';
import type { AuthUser } from '../../types/express';
import { AppError } from '../../utils/AppError';
import { addMinutes, addSeconds, type Clock } from '../../utils/clock';
import { toObjectId } from '../../utils/ids';
import { isDuplicateKeyError } from '../../utils/mongoErrors';
import { skipFor, toPaginated } from '../../utils/pagination';
import { withTransaction } from '../../utils/withTransaction';
import {
  SETTLEMENT_OUTCOME,
  type PaymentSettlementService,
} from '../payments/paymentSettlement.service';
import { COURSE_SUMMARY_FIELDS, type CourseSummarySource } from '../courses/course.mapper';
import { CourseModel } from '../courses/course.model';
import { HAS_FREE_SEAT, TAKE_SEAT } from '../courses/course.seats';
import type { UserSummarySource } from '../users/user.mapper';
import type { UserService } from '../users/user.service';
import {
  toAdminBookingDto,
  toBookingDto,
  type AdminPopulatedBooking,
  type PopulatedBooking,
} from './booking.mapper';
import { BookingModel, type BookingDocumentLean, type BookingRecord } from './booking.model';
import { transitionBooking } from './booking.stateMachine';

const BOOKING_NOT_FOUND = 'Booking not found';
const USER_SUMMARY_FIELDS = 'name email';
const END_OF_DAY_MS = 86_400_000 - 1;
/** Expiry sweep: bookings per batch, and batches per run (the rest wait for the next run). */
const EXPIRY_BATCH_SIZE = 100;
const EXPIRY_MAX_BATCHES_PER_RUN = 10;

export interface CreateBookingResult {
  booking: BookingDto;
  /** `false` when the caller's existing pending booking was returned instead. */
  created: boolean;
}

export interface ExpirySweepResult {
  checked: number;
  expired: number;
  /** Bookings left alone because the gateway showed their payment had gone through. */
  settled: number;
  /** Bookings skipped because the gateway could not be asked; retried on the next run. */
  skipped: number;
}

function notFound(): AppError {
  return new AppError(ERROR_CODE.NOT_FOUND, BOOKING_NOT_FOUND);
}

function alreadyBooked(bookingId: Types.ObjectId): AppError {
  return new AppError(ERROR_CODE.ALREADY_BOOKED, 'You have already booked this course', {
    meta: { bookingId: bookingId.toString() },
  });
}

export function createBookingService(deps: {
  config: AppConfig;
  clock: Clock;
  logger: Logger;
  userService: UserService;
  /** Asks the gateway about an order before its booking is expired. */
  settlement: Pick<PaymentSettlementService, 'confirmOrderIfPaid'>;
}) {
  const { config, clock, logger, userService, settlement } = deps;

  async function loadBookingDto(filter: QueryFilter<BookingRecord>): Promise<BookingDto | null> {
    const booking = await BookingModel.findOne(filter)
      .populate<{ course: CourseSummarySource }>('course', COURSE_SUMMARY_FIELDS)
      .lean<PopulatedBooking>();
    return booking ? toBookingDto(booking) : null;
  }

  async function loadBookingDtoOrThrow(id: Types.ObjectId): Promise<BookingDto> {
    const booking = await loadBookingDto({ _id: id });
    if (!booking) throw new Error(`Booking ${id.toString()} vanished after being written`);
    return booking;
  }

  function findActiveBooking(userId: string, courseId: string) {
    return BookingModel.findOne({
      user: toObjectId(userId),
      course: toObjectId(courseId),
      isActive: true,
    }).lean();
  }

  /** Explains why the guarded seat decrement matched nothing. */
  async function seatUnavailableReason(courseId: string, now: Date, session: ClientSession) {
    const course = await CourseModel.findById(courseId, { status: 1, type: 1, startDate: 1 })
      .session(session)
      .lean();
    if (!course) return new AppError(ERROR_CODE.NOT_FOUND, 'Course not found');
    const started =
      course.type === COURSE_TYPE.WORKSHOP && (!course.startDate || course.startDate <= now);
    if (course.status !== COURSE_STATUS.PUBLISHED || started) {
      return new AppError(ERROR_CODE.COURSE_NOT_BOOKABLE, 'This course is not open for booking');
    }
    return new AppError(ERROR_CODE.SEATS_UNAVAILABLE, 'No seats left');
  }

  /**
   * Takes a seat and inserts the pending booking in one transaction. The seat decrement is a
   * single guarded update (`seatsAvailable > 0`), so two buyers of the last seat cannot both
   * match it; if the insert fails, the decrement rolls back with it. A recorded course has no
   * date or seat limit, so it only needs to be published.
   */
  async function reserveSeat(userId: string, courseId: string): Promise<Types.ObjectId> {
    return withTransaction(async (session) => {
      const now = clock();
      const course = await CourseModel.findOneAndUpdate(
        {
          _id: toObjectId(courseId),
          status: COURSE_STATUS.PUBLISHED,
          $and: [
            { $or: [{ type: { $ne: COURSE_TYPE.WORKSHOP } }, { startDate: { $gt: now } }] },
            HAS_FREE_SEAT,
          ],
        },
        TAKE_SEAT,
        {
          session,
          returnDocument: 'after',
          projection: { price: 1, currency: 1 },
          updatePipeline: true,
        },
      ).lean();
      if (!course) throw await seatUnavailableReason(courseId, now, session);

      const [booking] = await BookingModel.create(
        [
          {
            user: toObjectId(userId),
            course: course._id,
            status: BOOKING_STATUS.PENDING,
            amount: course.price,
            currency: course.currency,
            isActive: true,
            expiresAt: addMinutes(now, config.booking.holdMinutes),
            paymentAttempts: 0,
            // The app clock, not the database's: the "popular" ranking counts recent bookings.
            createdAt: now,
            statusHistory: [
              {
                from: null,
                to: BOOKING_STATUS.PENDING,
                at: now,
                reason: 'Seat reserved',
                source: BOOKING_TRANSITION_SOURCE.USER,
              },
            ],
          },
        ],
        { session },
      );
      if (!booking) throw new Error('Booking insert returned nothing');
      return booking._id;
    });
  }

  /** pending → expired, releasing the seat. Returns false if something else moved it first. */
  function expireBooking(bookingId: Types.ObjectId): Promise<boolean> {
    return withTransaction((session) =>
      transitionBooking({
        bookingId,
        from: BOOKING_STATUS.PENDING,
        to: BOOKING_STATUS.EXPIRED,
        reason: 'Hold expired without payment',
        source: BOOKING_TRANSITION_SOURCE.EXPIRY_JOB,
        at: clock(),
        session,
      }),
    );
  }

  /**
   * Resolves the caller's active booking for the course: a live pending one is resumed, a
   * confirmed one is ALREADY_BOOKED. A pending hold that has run out and never reached
   * Checkout is expired on the spot so the user can book again at once. One with an order
   * is left to the expiry job, which checks the gateway for a captured payment first.
   */
  async function resolveExistingBooking(
    existing: BookingDocumentLean,
  ): Promise<CreateBookingResult | null> {
    if (existing.status === BOOKING_STATUS.CONFIRMED) throw alreadyBooked(existing._id);
    const holdOver = existing.expiresAt <= clock();
    if (holdOver && !existing.razorpayOrderId && (await expireBooking(existing._id))) return null;
    return { booking: await loadBookingDtoOrThrow(existing._id), created: false };
  }

  return {
    /**
     * `POST /bookings`. Retries and parallel requests from one user end with one booking and
     * one seat: a pending booking is returned, and a racing insert hits the partial unique
     * index, which aborts its transaction (rolling back its seat) and returns the winner.
     */
    async createBooking(userId: string, courseId: string): Promise<CreateBookingResult> {
      const existing = await findActiveBooking(userId, courseId);
      if (existing) {
        const resolved = await resolveExistingBooking(existing);
        if (resolved) return resolved;
      }

      try {
        const bookingId = await reserveSeat(userId, courseId);
        return { booking: await loadBookingDtoOrThrow(bookingId), created: true };
      } catch (error) {
        if (!isDuplicateKeyError(error, 'course')) throw error;
        const winner = await findActiveBooking(userId, courseId);
        if (!winner) throw new AppError(ERROR_CODE.CONFLICT, 'Please try booking again');
        if (winner.status === BOOKING_STATUS.CONFIRMED) throw alreadyBooked(winner._id);
        return { booking: await loadBookingDtoOrThrow(winner._id), created: false };
      }
    },

    /** The caller's bookings, newest first. */
    async listMine(userId: string, query: MyBookingsQuery): Promise<Paginated<BookingDto>> {
      const filter: QueryFilter<BookingRecord> = { user: toObjectId(userId) };
      if (query.status) filter.status = query.status;
      if (query.courseId) filter.course = toObjectId(query.courseId);
      const [bookings, total] = await Promise.all([
        BookingModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .populate<{ course: CourseSummarySource }>('course', COURSE_SUMMARY_FIELDS)
          .lean<PopulatedBooking[]>(),
        BookingModel.countDocuments(filter),
      ]);
      return toPaginated(bookings.map(toBookingDto), total, query);
    },

    /** Owner or admin. Anyone else gets 404, not 403, so booking ids cannot be probed. */
    async getVisible(caller: AuthUser, bookingId: string): Promise<BookingDto> {
      const filter: QueryFilter<BookingRecord> = { _id: toObjectId(bookingId) };
      if (caller.role !== ROLE.ADMIN) filter.user = toObjectId(caller.id);
      const booking = await loadBookingDto(filter);
      if (!booking) throw notFound();
      return booking;
    },

    /** Owner, pending only. The seat is released once, in the same transaction as the change. */
    async cancel(userId: string, bookingId: string): Promise<BookingDto> {
      const booking = await BookingModel.findOne({
        _id: toObjectId(bookingId),
        user: toObjectId(userId),
      }).lean();
      if (!booking) throw notFound();

      const notCancellable = new AppError(
        ERROR_CODE.CONFLICT,
        'Only bookings awaiting payment can be cancelled',
      );
      if (booking.status !== BOOKING_STATUS.PENDING) throw notCancellable;

      const cancelled = await withTransaction((session) =>
        transitionBooking({
          bookingId: booking._id,
          from: BOOKING_STATUS.PENDING,
          to: BOOKING_STATUS.CANCELLED,
          reason: 'Cancelled by the user',
          source: BOOKING_TRANSITION_SOURCE.USER,
          at: clock(),
          session,
        }),
      );
      // Moved by someone else in the meantime (paid, expired or cancelled in another tab).
      if (!cancelled) throw notCancellable;
      return loadBookingDtoOrThrow(booking._id);
    },

    /**
     * Expires pending bookings whose hold ended more than the grace period ago, in batches.
     * A booking that has an order is first checked against the gateway: a captured payment
     * confirms it instead, and if the gateway cannot be reached it is left for the next run,
     * so a paid booking is never expired because a webhook was late.
     * Safe to run concurrently with itself: each expiry is a conditional transition.
     */
    async expireOverdueBookings(): Promise<ExpirySweepResult> {
      const result: ExpirySweepResult = { checked: 0, expired: 0, settled: 0, skipped: 0 };
      const cutoff = addSeconds(clock(), -config.booking.expiryGraceSeconds);

      // Bookings that stay pending after being looked at must not fill every batch.
      const leftPending: Types.ObjectId[] = [];

      for (let batch = 0; batch < EXPIRY_MAX_BATCHES_PER_RUN; batch += 1) {
        const due = await BookingModel.find(
          {
            status: BOOKING_STATUS.PENDING,
            expiresAt: { $lte: cutoff },
            _id: { $nin: leftPending },
          },
          { _id: 1, razorpayOrderId: 1 },
        )
          .sort({ expiresAt: 1 })
          .limit(EXPIRY_BATCH_SIZE)
          .lean();

        for (const booking of due) {
          result.checked += 1;
          try {
            if (booking.razorpayOrderId) {
              const found = await settlement.confirmOrderIfPaid(
                booking.razorpayOrderId,
                PAYMENT_VERIFIED_VIA.RECONCILIATION,
              );
              if (found.outcome !== SETTLEMENT_OUTCOME.NOT_CAPTURED) {
                result.settled += 1;
                continue;
              }
            }
            if (await expireBooking(booking._id)) result.expired += 1;
          } catch (error) {
            result.skipped += 1;
            leftPending.push(booking._id);
            logger.error(
              { err: error, bookingId: booking._id.toString() },
              'Could not expire booking',
            );
          }
        }
        if (due.length < EXPIRY_BATCH_SIZE) break;
      }

      if (result.expired > 0 || result.settled > 0) logger.info(result, 'Expiry sweep finished');
      return result;
    },

    /** Every user's bookings with filters; populated user and course. */
    async listForAdmin(query: AdminBookingsQuery): Promise<Paginated<AdminBookingDto>> {
      const filter: QueryFilter<BookingRecord> = {};
      if (query.status) filter.status = query.status;
      if (query.courseId) filter.course = toObjectId(query.courseId);
      if (query.email) filter.user = { $in: await userService.findIdsByEmailFragment(query.email) };
      if (query.from || query.to) {
        filter.createdAt = {
          ...(query.from ? { $gte: new Date(query.from) } : {}),
          // `to` is an inclusive calendar day (UTC).
          ...(query.to ? { $lte: new Date(Date.parse(query.to) + END_OF_DAY_MS) } : {}),
        };
      }

      const [bookings, total] = await Promise.all([
        BookingModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skipFor(query))
          .limit(query.limit)
          .populate<{ course: CourseSummarySource }>('course', COURSE_SUMMARY_FIELDS)
          .populate<{ user: UserSummarySource }>('user', USER_SUMMARY_FIELDS)
          .lean<AdminPopulatedBooking[]>(),
        BookingModel.countDocuments(filter),
      ]);
      return toPaginated(bookings.map(toAdminBookingDto), total, query);
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;
