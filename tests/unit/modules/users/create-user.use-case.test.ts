import { ConflictError } from '../../../../src/kernel/errors/app-errors';
import { CreateUserUseCase } from '../../../../src/modules/users/use-cases/create-user.use-case';
import { FakePasswordHasher, InMemoryUserRepository } from './fakes';

describe('CreateUserUseCase', () => {
  let repository: InMemoryUserRepository;
  let useCase: CreateUserUseCase;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    useCase = new CreateUserUseCase(repository, new FakePasswordHasher());
  });

  it('creates the user with the hashed password', async () => {
    const user = await useCase.execute({
      nombre: 'Juan Pérez',
      email: 'juan@example.com',
      password: 'Admin12345',
      rol: 'USER',
      estatus: 'ACTIVO',
    });

    expect(user.id).toBeDefined();
    expect(user.passwordHash).toBe('hashed:Admin12345');
    expect(user).not.toHaveProperty('password');
  });

  it('rejects an email that is already registered', async () => {
    await repository.seed({ email: 'juan@example.com' });

    await expect(
      useCase.execute({
        nombre: 'Otro Juan',
        email: 'juan@example.com',
        password: 'Admin12345',
        rol: 'USER',
        estatus: 'ACTIVO',
      }),
    ).rejects.toThrow(ConflictError);
  });
});
