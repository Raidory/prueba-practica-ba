import type { PaginatedResult } from '../../../../src/kernel/contracts';
import type { PasswordHasher } from '../../../../src/kernel/crypto/password-hasher.port';
import type { User } from '../../../../src/modules/users/entities/user.entity';
import type {
  NewUser,
  UserChanges,
  UserListFilter,
  UserRepository,
} from '../../../../src/modules/users/use-cases/ports/user.repository.port';

/** Repository that keeps users in memory, so use cases can be tested without MongoDB. */
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();
  private nextId = 1;

  async create(data: NewUser): Promise<User> {
    const now = new Date();
    const user: User = {
      ...data,
      // Same format as a Mongo ObjectId, so the HTTP id validation accepts it.
      id: String(this.nextId++).padStart(24, '0'),
      tokenVersion: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return { ...user };
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = [...this.users.values()].find((item) => item.email === email);
    return user ? { ...user } : null;
  }

  async findMany({ page, limit, estatus }: UserListFilter): Promise<PaginatedResult<User>> {
    const matches = [...this.users.values()].filter(
      (user) => estatus === undefined || user.estatus === estatus,
    );
    const start = (page - 1) * limit;
    return { entities: matches.slice(start, start + limit), total: matches.length };
  }

  async update(id: string, changes: UserChanges): Promise<User | null> {
    const user = this.users.get(id);
    if (!user) {
      return null;
    }
    const updated: User = { ...user, ...changes, updatedAt: new Date() };
    this.users.set(id, updated);
    return { ...updated };
  }

  async revokeTokens(id: string): Promise<void> {
    const user = this.users.get(id);
    if (user) {
      this.users.set(id, { ...user, tokenVersion: user.tokenVersion + 1 });
    }
  }

  /** Adds a user with valid defaults, overriding only the fields a test cares about. */
  seed(overrides: Partial<NewUser> = {}): Promise<User> {
    return this.create({
      nombre: 'Juan Pérez',
      email: `user${this.nextId}@example.com`,
      passwordHash: 'hashed:Admin12345',
      rol: 'USER',
      estatus: 'ACTIVO',
      ...overrides,
    });
  }
}

/** Predictable hasher, so tests can check which password was hashed. */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  async compare(plain: string, hashed: string): Promise<boolean> {
    return hashed === `hashed:${plain}`;
  }
}
