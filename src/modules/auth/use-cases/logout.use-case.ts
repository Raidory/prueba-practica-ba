import type { UseCase } from '../../../kernel/contracts';
import type { UserActor } from '../../users/entities/user.entity';
import type { UserRepository } from '../../users/use-cases/ports/user.repository.port';

/** Revokes every token of the authenticated user (logout from all sessions). */
export class LogoutUseCase implements UseCase<UserActor, void> {
  constructor(private readonly repository: UserRepository) {}

  execute(actor: UserActor): Promise<void> {
    return this.repository.revokeTokens(actor.id);
  }
}
