import { ForbiddenError } from '../../../kernel/errors/app-errors';
import type { UserActor } from '../entities/user.entity';

export function assertAdminOrSelf(actor: UserActor, userId: string): void {
  if (actor.rol !== 'ADMIN' && actor.id !== userId) {
    throw new ForbiddenError();
  }
}
