import { NotFoundError } from '../../../../src/kernel/errors/app-errors';
import { DeleteUserUseCase } from '../../../../src/modules/users/use-cases/delete-user.use-case';
import { InMemoryUserRepository } from './fakes';

describe('DeleteUserUseCase', () => {
  let repository: InMemoryUserRepository;
  let useCase: DeleteUserUseCase;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    useCase = new DeleteUserUseCase(repository);
  });

  it('deactivates the user instead of removing it', async () => {
    const user = await repository.seed();

    await useCase.execute(user.id);

    const stored = await repository.findById(user.id);
    expect(stored).not.toBeNull();
    expect(stored?.estatus).toBe('INACTIVO');
  });

  it('does nothing when the user is already inactive', async () => {
    const user = await repository.seed({ estatus: 'INACTIVO' });

    await expect(useCase.execute(user.id)).resolves.toBeUndefined();
  });

  it('fails when the user does not exist', async () => {
    await expect(useCase.execute('missing-id')).rejects.toThrow(NotFoundError);
  });
});
