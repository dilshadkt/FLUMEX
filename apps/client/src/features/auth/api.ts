import type { AuthResponse, LoginInput, RegisterInput, UserDto } from '@app/shared';
import { getData, postData } from '@/lib/apiClient';

export const authApi = {
  login: (input: LoginInput) => postData<AuthResponse>('/auth/login', input),
  register: (input: RegisterInput) => postData<AuthResponse>('/auth/register', input),
  logout: () => postData<null>('/auth/logout'),
  me: () => getData<UserDto>('/auth/me'),
};
