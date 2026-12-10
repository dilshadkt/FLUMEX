import { Types } from 'mongoose';

export function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export function isObjectIdString(value: string): boolean {
  return Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);
}
