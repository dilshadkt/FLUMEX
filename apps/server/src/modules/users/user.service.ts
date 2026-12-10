import type { UserDto } from '@app/shared';
import { isObjectIdString } from '../../utils/ids';
import { escapeRegex } from '../../utils/text';
import { toUserDto } from './user.mapper';
import { UserModel } from './user.model';

/** User lookups shared by auth and admin filters. Creation lives in the auth service. */
export function createUserService() {
  return {
    async findById(id: string): Promise<UserDto | null> {
      if (!isObjectIdString(id)) return null;
      const user = await UserModel.findById(id).lean();
      return user ? toUserDto(user) : null;
    },

    /** Ids of users whose email contains `fragment` (admin booking filter). */
    async findIdsByEmailFragment(fragment: string) {
      const users = await UserModel.find(
        { email: { $regex: escapeRegex(fragment.toLowerCase()) } },
        { _id: 1 },
      ).lean();
      return users.map((user) => user._id);
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
