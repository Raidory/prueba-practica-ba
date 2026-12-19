import { randomUUID } from 'node:crypto';
import type { UseCase } from '../../../kernel/contracts';
import type { PasswordHasher } from '../../../kernel/crypto/password-hasher.port';
import { UnauthorizedError } from '../../../kernel/errors/app-errors';
import type { UserRepository } from '../../users/use-cases/ports/user.repository.port';
import type { LoginDto, LoginResultDto } from '../dtos/login.dto';
import type { TokenService } from './ports/token.service.port';

/**
 * Checks the credentials and returns an access token.
 * Every failure gives the same error, so nobody can learn which emails are registered.
 */
export class LoginUseCase implements UseCase<LoginDto, LoginResultDto> {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly repository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly expiresIn: string,
  ) {}

  async execute({ email, password }: LoginDto): Promise<LoginResultDto> {
    const user = await this.repository.findByEmail(email);

    // When the user does not exist, a password is still compared so the response takes
    // the same time, and the email cannot be guessed by measuring it.
    const passwordMatches = user
      ? await this.passwordHasher.compare(password, user.passwordHash)
      : await this.passwordHasher.compare(password, await this.getDummyHash());

    if (!user || !passwordMatches || user.estatus !== 'ACTIVO') {
      throw new UnauthorizedError('Invalid credentials');
    }

    return {
      accessToken: this.tokenService.sign({ sub: user.id, rol: user.rol, ver: user.tokenVersion }),
      tokenType: 'Bearer',
      expiresIn: this.expiresIn,
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.passwordHasher.hash(randomUUID());
    return this.dummyHash;
  }
}
