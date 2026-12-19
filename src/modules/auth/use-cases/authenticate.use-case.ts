import type { UseCase } from '../../../kernel/contracts';
import { UnauthorizedError } from '../../../kernel/errors/app-errors';
import type { UserActor } from '../../users/entities/user.entity';
import type { UserRepository } from '../../users/use-cases/ports/user.repository.port';
import type { TokenService } from './ports/token.service.port';

/**
 * Turns an access token into the authenticated user.
 * Besides signature and expiration, checks the user still exists, is ACTIVO and the token
 * was not revoked. The rol comes from the DB, so a rol change applies right away.
 */
export class AuthenticateUseCase implements UseCase<string, UserActor> {
  constructor(
    private readonly tokenService: TokenService,
    private readonly repository: UserRepository,
  ) {}

  async execute(token: string): Promise<UserActor> {
    const payload = this.tokenService.verify(token);

    const user = await this.repository.findById(payload.sub);
    if (!user || user.estatus !== 'ACTIVO' || user.tokenVersion !== payload.ver) {
      throw new UnauthorizedError('Token revoked');
    }

    return { id: user.id, rol: user.rol };
  }
}
