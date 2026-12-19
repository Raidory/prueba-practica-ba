import type { UseCase } from '../../../kernel/contracts';
import { NotFoundError } from '../../../kernel/errors/app-errors';
import type { User, UserActor } from '../entities/user.entity';
import type { UserRepository } from './ports/user.repository.port';
import { assertAdminOrSelf } from './user-authorization';

export type GetUserInput = {
  id: string;
  actor: UserActor;
};

export class GetUserUseCase implements UseCase<GetUserInput, User> {
  constructor(private readonly repository: UserRepository) {}

  async execute({ id, actor }: GetUserInput): Promise<User> {
    assertAdminOrSelf(actor, id);

    const user = await this.repository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    return user;
  }
}
