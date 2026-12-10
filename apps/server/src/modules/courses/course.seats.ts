import { COURSE_TYPE } from '@app/shared';
import type { PipelineStage } from 'mongoose';

/*
 * Seat bookkeeping as pipeline updates, so one atomic write handles both kinds of course:
 * a workshop has a seat counter; a recorded course (any other type) has no limit and only
 * counts its learners. Keying this on `type` keeps it correct for courses stored before
 * recorded courses existed, which may still carry an old capacity.
 */

const IS_WORKSHOP = { $eq: ['$type', COURSE_TYPE.WORKSHOP] };

/** Learners now, for documents written before `enrolledCount` existed. */
const CURRENT_ENROLLED = {
  $ifNull: [
    '$enrolledCount',
    { $cond: [IS_WORKSHOP, { $subtract: ['$capacity', '$seatsAvailable'] }, 0] },
  ],
};

/** Matches a course that has room for one more learner. */
export const HAS_FREE_SEAT = {
  $or: [{ type: { $ne: COURSE_TYPE.WORKSHOP } }, { seatsAvailable: { $gt: 0 } }],
};

/** Matches a course with a seat to give back; the guard keeps `seatsAvailable ≤ capacity`. */
export const HAS_TAKEN_SEAT = {
  $or: [
    { type: { $ne: COURSE_TYPE.WORKSHOP } },
    { $expr: { $lt: ['$seatsAvailable', '$capacity'] } },
  ],
};

export const TAKE_SEAT: PipelineStage.Set[] = [
  {
    $set: {
      seatsAvailable: {
        $cond: [IS_WORKSHOP, { $subtract: ['$seatsAvailable', 1] }, '$seatsAvailable'],
      },
      enrolledCount: { $add: [CURRENT_ENROLLED, 1] },
    },
  },
];

export const RELEASE_SEAT: PipelineStage.Set[] = [
  {
    $set: {
      seatsAvailable: {
        $cond: [IS_WORKSHOP, { $add: ['$seatsAvailable', 1] }, '$seatsAvailable'],
      },
      enrolledCount: { $max: [0, { $subtract: [CURRENT_ENROLLED, 1] }] },
    },
  },
];

/** The ranking expression for the `enrolled` sort. */
export const ENROLLED_RANK = CURRENT_ENROLLED;
