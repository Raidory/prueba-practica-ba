import type { Role } from '../../../users/entities/user.entity';

/**
 * Data carried by the access token. sub is the user id, as the JWT standard names it.
 * ver is the tokenVersion of the user when the token was issued.
 */
export type TokenPayload = {
  sub: string;
  rol: Role;
  ver: number;
};

export interface TokenService {
  /** Creates a signed access token that expires. */
  sign(payload: TokenPayload): string;
  /** Checks signature and expiration. Throws UnauthorizedError if the token is not valid. */
  verify(token: string): TokenPayload;
}
