import { ForbiddenError, NotFoundError } from '../../../../src/kernel/errors/app-errors';
import { GetUserUseCase } from '../../../../src/modules/users/use-cases/get-user.use-case';
import { InMemoryUserRepository } from './fakes';

describe('GetUserUseCase', () => {
  let repository: InMemoryUserRepository;
  let useCase: GetUserUseCase;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    useCase = new GetUserUseCase(repository);
  });

  it('lets an ADMIN get any user', async () => {
    const user = await repository.seed();

    const result = await useCase.execute({ id: user.id, actor: { id: 'admin-id', rol: 'ADMIN' } });

    expect(result.id).toBe(user.id);
  });

  it('lets a USER get itself', async () => {
    const user = await repository.seed();

    const result = await useCase.execute({ id: user.id, actor: { id: user.id, rol: 'USER' } });

    expect(result.id).toBe(user.id);
  });

  it('does not let a USER get another user', async () => {
    const other = await repository.seed();

    await expect(
      useCase.execute({ id: other.id, actor: { id: 'my-id', rol: 'USER' } }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('answers forbidden to a USER even if the other user does not exist', async () => {
    await expect(
      useCase.execute({ id: 'missing-id', actor: { id: 'my-id', rol: 'USER' } }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('fails when the user does not exist', async () => {
    await expect(
      useCase.execute({ id: 'missing-id', actor: { id: 'admin-id', rol: 'ADMIN' } }),
    ).rejects.toThrow(NotFoundError);
  });
});
