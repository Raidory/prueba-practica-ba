import type { PaginatedConsult, PaginatedResult } from '../../../../kernel/contracts';
import type { Status, User } from '../../entities/user.entity';

export type NewUser = Omit<User, 'id' | 'createdAt' | 'updatedAt'>;

export type UserChanges = Partial<NewUser>;

export type UserListFilter = PaginatedConsult & {
  estatus?: Status;
};

export interface UserRepository {
  create(data: NewUser): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findMany(filter: UserListFilter): Promise<PaginatedResult<User>>;
  update(id: string, changes: UserChanges): Promise<User | null>;
}
