import type { UseCase } from '../../../kernel/contracts';
import type { PasswordHasher } from '../../../kernel/crypto/password-hasher.port';
import { ConflictError } from '../../../kernel/errors/app-errors';
import type { CreateUserDto } from '../dtos/create-user.dto';
import type { User } from '../entities/user.entity';
import type { UserRepository } from './ports/user.repository.port';

export class CreateUserUseCase implements UseCase<CreateUserDto, User> {
  constructor(
    private readonly repository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(payload: CreateUserDto): Promise<User> {
    const existing = await this.repository.findByEmail(payload.email);
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    const { password, ...data } = payload;
    const passwordHash = await this.passwordHasher.hash(password);

    return this.repository.create({ ...data, passwordHash });
  }
}
