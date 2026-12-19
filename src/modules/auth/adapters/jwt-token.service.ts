import jwt, { type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../../../kernel/errors/app-errors';
import { ROLES } from '../../users/entities/user.entity';
import type { TokenPayload, TokenService } from '../use-cases/ports/token.service.port';

/** Only HS256 is accepted, so a token signed with another algorithm (or "none") is rejected. */
const ALGORITHM = 'HS256';

/**
 * TokenService backed by jsonwebtoken.
 */
export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  sign({ sub, rol, ver }: TokenPayload): string {
    return jwt.sign({ rol, ver }, this.secret, {
      algorithm: ALGORITHM,
      subject: sub,
      expiresIn: this.expiresIn as NonNullable<SignOptions['expiresIn']>,
    });
  }

  verify(token: string): TokenPayload {
    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, this.secret, { algorithms: [ALGORITHM] });
    } catch (error) {
      const message =
        error instanceof jwt.TokenExpiredError ? 'Token expired' : 'Invalid token';
      throw new UnauthorizedError(message);
    }

    if (
      typeof decoded === 'string' ||
      typeof decoded.sub !== 'string' ||
      !ROLES.includes(decoded['rol']) ||
      !Number.isInteger(decoded['ver'])
    ) {
      throw new UnauthorizedError('Invalid token');
    }

    return { sub: decoded.sub, rol: decoded['rol'], ver: decoded['ver'] };
  }
}
