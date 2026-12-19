import type { User } from '../entities/user.entity';

export type UserResponseDto = Omit<User, 'passwordHash'>;

export function toUserResponse(user: User): UserResponseDto {
  const { passwordHash: _passwordHash, ...response } = user;
  return response;
}
