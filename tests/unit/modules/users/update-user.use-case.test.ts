import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../../src/kernel/errors/app-errors';
import type { User } from '../../../../src/modules/users/entities/user.entity';
import { UpdateUserUseCase } from '../../../../src/modules/users/use-cases/update-user.use-case';
import { FakePasswordHasher, InMemoryUserRepository } from './fakes';

describe('UpdateUserUseCase', () => {
  let repository: InMemoryUserRepository;
  let useCase: UpdateUserUseCase;
  let user: User;

  beforeEach(async () => {
    repository = new InMemoryUserRepository();
    useCase = new UpdateUserUseCase(repository, new FakePasswordHasher());
    user = await repository.seed({ email: 'juan@example.com' });
  });

  const asSelf = () => ({ id: user.id, rol: 'USER' as const });
  const asAdmin = { id: 'admin-id', rol: 'ADMIN' as const };

  it('lets a USER update its own data', async () => {
    const result = await useCase.execute({
      id: user.id,
      changes: { nombre: 'Juan Actualizado', telefono: '5512345678' },
      actor: asSelf(),
    });

    expect(result.nombre).toBe('Juan Actualizado');
    expect(result.telefono).toBe('5512345678');
    expect(result.email).toBe('juan@example.com');
  });

  it('does not let a USER change its own rol', async () => {
    await expect(
      useCase.execute({ id: user.id, changes: { rol: 'ADMIN' }, actor: asSelf() }),
    ).rejects.toThrow(ForbiddenError);

    expect((await repository.findById(user.id))?.rol).toBe('USER');
  });

  it('does not let a USER change its own estatus', async () => {
    await expect(
      useCase.execute({ id: user.id, changes: { estatus: 'INACTIVO' }, actor: asSelf() }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('does not let a USER update another user', async () => {
    const other = await repository.seed();

    await expect(
      useCase.execute({ id: other.id, changes: { nombre: 'Hackeado' }, actor: asSelf() }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('lets an ADMIN change the rol and estatus of a user', async () => {
    const result = await useCase.execute({
      id: user.id,
      changes: { rol: 'ADMIN', estatus: 'INACTIVO' },
      actor: asAdmin,
    });

    expect(result.rol).toBe('ADMIN');
    expect(result.estatus).toBe('INACTIVO');
  });

  it('hashes the new password', async () => {
    const result = await useCase.execute({
      id: user.id,
      changes: { password: 'NuevaClave123' },
      actor: asSelf(),
    });

    expect(result.passwordHash).toBe('hashed:NuevaClave123');
    expect(result).not.toHaveProperty('password');
  });

  it('rejects an email already used by another user', async () => {
    await repository.seed({ email: 'ana@example.com' });

    await expect(
      useCase.execute({ id: user.id, changes: { email: 'ana@example.com' }, actor: asSelf() }),
    ).rejects.toThrow(ConflictError);
  });

  it('accepts sending the same email the user already has', async () => {
    const result = await useCase.execute({
      id: user.id,
      changes: { email: 'juan@example.com' },
      actor: asSelf(),
    });

    expect(result.email).toBe('juan@example.com');
  });

  it('fails when the user does not exist', async () => {
    await expect(
      useCase.execute({ id: 'missing-id', changes: { nombre: 'Nadie' }, actor: asAdmin }),
    ).rejects.toThrow(NotFoundError);
  });
});
