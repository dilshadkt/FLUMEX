import type { Role } from '../constants/roles';
import type { IsoDateString } from './api';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: IsoDateString;
}

/** The user as embedded in admin views of bookings and payments. */
export type UserSummaryDto = Pick<UserDto, 'id' | 'name' | 'email'>;

/** Returned by register, login and refresh. The refresh token travels only as a cookie. */
export interface AuthResponse {
  user: UserDto;
  accessToken: string;
}
