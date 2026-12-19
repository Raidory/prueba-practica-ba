import type { User } from '../entities/user.entity';

export type UserResponseDto = Omit<User, 'passwordHash' | 'tokenVersion'>;

export function toUserResponse(user: User): UserResponseDto {
  const { passwordHash: _passwordHash, tokenVersion: _tokenVersion, ...response } = user;
  return response;
}
