import { ListUsersUseCase } from '../../../../src/modules/users/use-cases/list-users.use-case';
import { InMemoryUserRepository } from './fakes';

describe('ListUsersUseCase', () => {
  let repository: InMemoryUserRepository;
  let useCase: ListUsersUseCase;

  beforeEach(async () => {
    repository = new InMemoryUserRepository();
    useCase = new ListUsersUseCase(repository);
    for (let i = 0; i < 3; i++) {
      await repository.seed({ estatus: 'ACTIVO' });
    }
    await repository.seed({ estatus: 'INACTIVO' });
  });

  it('returns the requested page and the total', async () => {
    const result = await useCase.execute({ page: 2, limit: 3 });

    expect(result.entities).toHaveLength(1);
    expect(result.total).toBe(4);
  });

  it('filters by estatus', async () => {
    const result = await useCase.execute({ page: 1, limit: 10, estatus: 'INACTIVO' });

    expect(result.total).toBe(1);
    expect(result.entities.every((user) => user.estatus === 'INACTIVO')).toBe(true);
  });
});
