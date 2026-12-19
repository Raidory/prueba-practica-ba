import type { UseCase } from '../../../kernel/contracts';
import { NotFoundError } from '../../../kernel/errors/app-errors';
import type { UserRepository } from './ports/user.repository.port';

export class DeleteUserUseCase implements UseCase<string, void> {
  constructor(private readonly repository: UserRepository) {}

  async execute(id: string): Promise<void> {
    const user = await this.repository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (user.estatus === 'INACTIVO') {
      return;
    }

    await this.repository.update(id, { estatus: 'INACTIVO' });
    await this.repository.revokeTokens(id);
  }
}
