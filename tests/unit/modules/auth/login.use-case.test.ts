import { UnauthorizedError } from '../../../../src/kernel/errors/app-errors';
import type {
  TokenPayload,
  TokenService,
} from '../../../../src/modules/auth/use-cases/ports/token.service.port';
import { LoginUseCase } from '../../../../src/modules/auth/use-cases/login.use-case';
import { FakePasswordHasher, InMemoryUserRepository } from '../users/fakes';

class FakeTokenService implements TokenService {
  sign(payload: TokenPayload): string {
    return `token:${payload.sub}:${payload.rol}`;
  }

  verify(): TokenPayload {
    throw new Error('Not used in these tests');
  }
}

describe('LoginUseCase', () => {
  let repository: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let useCase: LoginUseCase;

  beforeEach(async () => {
    repository = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    useCase = new LoginUseCase(repository, hasher, new FakeTokenService(), '1h');
    await repository.seed({ email: 'juan@example.com', passwordHash: 'hashed:Admin12345' });
  });

  it('returns an access token for valid credentials', async () => {
    const user = await repository.findByEmail('juan@example.com');

    const result = await useCase.execute({ email: 'juan@example.com', password: 'Admin12345' });

    expect(result).toEqual({
      accessToken: `token:${user!.id}:USER`,
      tokenType: 'Bearer',
      expiresIn: '1h',
    });
  });

  it('rejects a wrong password', async () => {
    await expect(
      useCase.execute({ email: 'juan@example.com', password: 'otra-clave' }),
    ).rejects.toThrow(new UnauthorizedError('Invalid credentials'));
  });

  it('rejects an unknown email with the same error', async () => {
    await expect(
      useCase.execute({ email: 'nadie@example.com', password: 'Admin12345' }),
    ).rejects.toThrow(new UnauthorizedError('Invalid credentials'));
  });

  it('still compares a password when the email is unknown', async () => {
    const compare = jest.spyOn(hasher, 'compare');

    await expect(
      useCase.execute({ email: 'nadie@example.com', password: 'Admin12345' }),
    ).rejects.toThrow(UnauthorizedError);

    expect(compare).toHaveBeenCalledTimes(1);
  });

  it('rejects an inactive user with the same error', async () => {
    await repository.seed({
      email: 'inactivo@example.com',
      passwordHash: 'hashed:Admin12345',
      estatus: 'INACTIVO',
    });

    await expect(
      useCase.execute({ email: 'inactivo@example.com', password: 'Admin12345' }),
    ).rejects.toThrow(new UnauthorizedError('Invalid credentials'));
  });
});
