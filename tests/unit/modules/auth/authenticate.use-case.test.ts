import { UnauthorizedError } from '../../../../src/kernel/errors/app-errors';
import { JwtTokenService } from '../../../../src/modules/auth/adapters/jwt-token.service';
import { AuthenticateUseCase } from '../../../../src/modules/auth/use-cases/authenticate.use-case';
import { LogoutUseCase } from '../../../../src/modules/auth/use-cases/logout.use-case';
import type { User } from '../../../../src/modules/users/entities/user.entity';
import { DeleteUserUseCase } from '../../../../src/modules/users/use-cases/delete-user.use-case';
import { UpdateUserUseCase } from '../../../../src/modules/users/use-cases/update-user.use-case';
import { FakePasswordHasher, InMemoryUserRepository } from '../users/fakes';

const tokenService = new JwtTokenService('test-secret-with-at-least-32-characters!!', '1h');

describe('AuthenticateUseCase and token revocation', () => {
  let repository: InMemoryUserRepository;
  let useCase: AuthenticateUseCase;
  let user: User;
  let token: string;

  beforeEach(async () => {
    repository = new InMemoryUserRepository();
    useCase = new AuthenticateUseCase(tokenService, repository);
    user = await repository.seed();
    token = tokenService.sign({ sub: user.id, rol: user.rol, ver: user.tokenVersion });
  });

  const revoked = new UnauthorizedError('Token revoked');

  it('accepts a valid token of an active user', async () => {
    await expect(useCase.execute(token)).resolves.toEqual({ id: user.id, rol: 'USER' });
  });

  it('takes the rol from the DB, not from the token', async () => {
    await repository.update(user.id, { rol: 'ADMIN' });

    await expect(useCase.execute(token)).resolves.toEqual({ id: user.id, rol: 'ADMIN' });
  });

  it('rejects the token after logout', async () => {
    await new LogoutUseCase(repository).execute({ id: user.id, rol: user.rol });

    await expect(useCase.execute(token)).rejects.toThrow(revoked);
  });

  it('rejects the token after the user is deactivated', async () => {
    await new DeleteUserUseCase(repository).execute(user.id);

    await expect(useCase.execute(token)).rejects.toThrow(revoked);
  });

  it('rejects the token after a password change', async () => {
    await new UpdateUserUseCase(repository, new FakePasswordHasher()).execute({
      id: user.id,
      changes: { password: 'NuevaClave123' },
      actor: { id: user.id, rol: 'USER' },
    });

    await expect(useCase.execute(token)).rejects.toThrow(revoked);
  });

  it('keeps the token valid after a change of nombre', async () => {
    await new UpdateUserUseCase(repository, new FakePasswordHasher()).execute({
      id: user.id,
      changes: { nombre: 'Juan Actualizado' },
      actor: { id: user.id, rol: 'USER' },
    });

    await expect(useCase.execute(token)).resolves.toEqual({ id: user.id, rol: 'USER' });
  });

  it('rejects a token of a user that no longer exists', async () => {
    const orphan = tokenService.sign({ sub: 'missing-id', rol: 'USER', ver: 0 });

    await expect(useCase.execute(orphan)).rejects.toThrow(revoked);
  });
});
