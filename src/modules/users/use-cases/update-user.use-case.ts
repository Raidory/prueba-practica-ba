import type { UseCase } from '../../../kernel/contracts';
import type { PasswordHasher } from '../../../kernel/crypto/password-hasher.port';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../kernel/errors/app-errors';
import type { UpdateUserDto } from '../dtos/update-user.dto';
import type { User, UserActor } from '../entities/user.entity';
import type { UserChanges, UserRepository } from './ports/user.repository.port';
import { assertAdminOrSelf } from './user-authorization';

export type UpdateUserInput = {
  id: string;
  changes: UpdateUserDto;
  actor: UserActor;
};

export class UpdateUserUseCase implements UseCase<UpdateUserInput, User> {
  constructor(
    private readonly repository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({ id, changes, actor }: UpdateUserInput): Promise<User> {
    assertAdminOrSelf(actor, id);

    if (actor.rol !== 'ADMIN' && (changes.rol !== undefined || changes.estatus !== undefined)) {
      throw new ForbiddenError('Only an ADMIN can change rol or estatus');
    }

    const current = await this.repository.findById(id);
    if (!current) {
      throw new NotFoundError('User not found');
    }

    if (changes.email !== undefined && changes.email !== current.email) {
      const owner = await this.repository.findByEmail(changes.email);
      if (owner && owner.id !== id) {
        throw new ConflictError('Email already registered');
      }
    }

    const { password, ...data } = changes;
    const userChanges: UserChanges = { ...data };
    if (password !== undefined) {
      userChanges.passwordHash = await this.passwordHasher.hash(password);
    }

    const updated = await this.repository.update(id, userChanges);
    if (!updated) {
      throw new NotFoundError('User not found');
    }

    // A new password, rol or estatus closes the sessions opened with the old values.
    if (password !== undefined || data.rol !== undefined || data.estatus !== undefined) {
      await this.repository.revokeTokens(id);
    }

    return updated;
  }
}
