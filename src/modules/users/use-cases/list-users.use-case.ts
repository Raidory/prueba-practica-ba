import type { PaginatedResult, UseCase } from '../../../kernel/contracts';
import type { User } from '../entities/user.entity';
import type { UserListFilter, UserRepository } from './ports/user.repository.port';

export class ListUsersUseCase implements UseCase<UserListFilter, PaginatedResult<User>> {
  constructor(private readonly repository: UserRepository) {}

  execute(payload: UserListFilter): Promise<PaginatedResult<User>> {
    return this.repository.findMany(payload);
  }
}
