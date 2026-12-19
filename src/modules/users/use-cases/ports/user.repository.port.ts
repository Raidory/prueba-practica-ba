import type { PaginatedConsult, PaginatedResult } from '../../../../kernel/contracts';
import type { Status, User } from '../../entities/user.entity';

/** tokenVersion starts at 0 and only changes through revokeTokens. */
export type NewUser = Omit<User, 'id' | 'tokenVersion' | 'createdAt' | 'updatedAt'>;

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
  /** Increments tokenVersion, so every token issued before stops being valid. */
  revokeTokens(id: string): Promise<void>;
}
