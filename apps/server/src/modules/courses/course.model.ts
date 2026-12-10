import {
  COURSE_STATUS,
  COURSE_STATUSES,
  COURSE_TYPES,
  CURRENCIES,
  CURRENCY,
  FIELD_LIMITS,
  type CourseStatus,
  type CourseType,
  type Currency,
} from '@app/shared';
import { model, Schema, type Types } from 'mongoose';

export interface CourseRecord {
  title: string;
  slug: string;
  description: string;
  type: CourseType;
  /** Integer paise. */
  price: number;
  currency: Currency;
  /** Workshops only; `null` for a recorded course. */
  startDate: Date | null;
  endDate: Date | null;
  /** Workshops only. */
  location: string | null;
  instructor: string;
  thumbnailUrl: string | null;
  /** Recorded courses only: a YouTube, Vimeo or video file link. */
  videoUrl: string | null;
  /** Workshops only; a recorded course has no seat limit. */
  capacity: number | null;
  /** Workshops: invariant `capacity − count(pending + confirmed bookings)`, kept by guarded updates. */
  seatsAvailable: number | null;
  /** Every type: `count(pending + confirmed bookings)`, changed in the same writes as the seats. */
  enrolledCount: number;
  status: CourseStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type CourseDocumentLean = CourseRecord & { _id: Types.ObjectId };

/** Whole numbers; `null` passes, for the seat fields a recorded course leaves empty. */
const integer = {
  validator: (value: unknown) => value === null || Number.isInteger(value),
  message: '{PATH} must be an integer',
};

const courseSchema = new Schema<CourseRecord>(
  {
    title: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.COURSE_TITLE_MAX },
    slug: { type: String, required: true, unique: true },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: FIELD_LIMITS.COURSE_DESCRIPTION_MAX,
    },
    type: { type: String, enum: COURSE_TYPES, required: true },
    price: { type: Number, required: true, min: 0, validate: integer },
    currency: { type: String, enum: CURRENCIES, required: true, default: CURRENCY.INR },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    location: { type: String, default: null, trim: true },
    instructor: { type: String, required: true, trim: true },
    thumbnailUrl: { type: String, default: null },
    videoUrl: { type: String, default: null },
    capacity: { type: Number, default: null, min: FIELD_LIMITS.CAPACITY_MIN, validate: integer },
    seatsAvailable: { type: Number, default: null, min: 0, validate: integer },
    enrolledCount: { type: Number, default: 0, min: 0, validate: integer },
    status: { type: String, enum: COURSE_STATUSES, required: true, default: COURSE_STATUS.DRAFT },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

courseSchema.index({ status: 1, startDate: 1 });
courseSchema.index({ title: 'text', description: 'text' });

export const CourseModel = model<CourseRecord>('Course', courseSchema);
