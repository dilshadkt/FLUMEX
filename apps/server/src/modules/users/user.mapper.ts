import type { UserDto, UserSummaryDto } from '@app/shared';
import type { PublicUserLean } from './user.model';

export function toUserDto(user: PublicUserLean): UserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

export type UserSummarySource = Pick<PublicUserLean, '_id' | 'name' | 'email'>;

export function toUserSummaryDto(user: UserSummarySource): UserSummaryDto {
  return { id: user._id.toString(), name: user.name, email: user.email };
}
