import type { Request, RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../../../kernel/errors/app-errors';
import type { Role, UserActor } from '../../../users/entities/user.entity';
import type { AuthenticateUseCase } from '../../use-cases/authenticate.use-case';

/**
 * Reads the Bearer token, validates it (signature, expiration, revocation) and sets req.actor.
 * Any problem with the token is a 401.
 */
export function authenticate(authenticateUseCase: AuthenticateUseCase): RequestHandler {
  return async (req, _res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      next(new UnauthorizedError());
      return;
    }

    try {
      req.actor = await authenticateUseCase.execute(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Lets the request continue only if the authenticated user has one of the roles.
 * Must run after authenticate. Authenticated but with another role is a 403.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.actor) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.actor.rol)) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}

/** Returns the authenticated user of a request that already went through authenticate. */
export function getActor(req: Request): UserActor {
  if (!req.actor) {
    throw new UnauthorizedError();
  }
  return req.actor;
}
