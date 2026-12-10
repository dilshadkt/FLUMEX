import { FIELD_LIMITS, ROLE, ROLES, type Role } from '@app/shared';
import { model, Schema, type Types } from 'mongoose';

export interface UserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocumentLean = UserRecord & { _id: Types.ObjectId };
/** A user as loaded by default: `passwordHash` is `select: false`. */
export type PublicUserLean = Omit<UserDocumentLean, 'passwordHash'>;

const userSchema = new Schema<UserRecord>(
  {
    name: { type: String, required: true, trim: true, maxlength: FIELD_LIMITS.NAME_MAX },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: FIELD_LIMITS.EMAIL_MAX,
    },
    // Never loaded unless a query asks for it with `.select('+passwordHash')`.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true, default: ROLE.USER },
  },
  { timestamps: true },
);

export const UserModel = model<UserRecord>('User', userSchema);
