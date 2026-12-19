import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../../../src/kernel/errors/app-errors';
import { authenticate, requireRole } from '../../../../src/modules/auth/adapters/http/auth.middlewares';
import { JwtTokenService } from '../../../../src/modules/auth/adapters/jwt-token.service';
import { AuthenticateUseCase } from '../../../../src/modules/auth/use-cases/authenticate.use-case';
import { InMemoryUserRepository } from '../users/fakes';

const tokenService = new JwtTokenService('test-secret-with-at-least-32-characters!!', '1h');

async function run(
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  req: Partial<Request>,
) {
  const next = jest.fn();
  await middleware(req as Request, {} as Response, next);
  return next;
}

describe('authenticate', () => {
  let repository: InMemoryUserRepository;
  let middleware: ReturnType<typeof authenticate>;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    middleware = authenticate(new AuthenticateUseCase(tokenService, repository));
  });

  it('sets the actor from a valid Bearer token', async () => {
    const user = await repository.seed();
    const token = tokenService.sign({ sub: user.id, rol: 'USER', ver: 0 });
    const req: Partial<Request> = { headers: { authorization: `Bearer ${token}` } };

    const next = await run(middleware, req);

    expect(next).toHaveBeenCalledWith();
    expect(req.actor).toEqual({ id: user.id, rol: 'USER' });
  });

  it.each([
    ['no header', undefined],
    ['another scheme', 'Basic abc123'],
    ['no token', 'Bearer'],
    ['an invalid token', 'Bearer not-a-jwt'],
  ])('answers 401 with %s', async (_case, authorization) => {
    const headers = authorization === undefined ? {} : { authorization };

    const next = await run(middleware, { headers });

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });
});

describe('requireRole', () => {
  it('lets an ADMIN continue', async () => {
    const next = await run(requireRole('ADMIN'), { actor: { id: 'admin-id', rol: 'ADMIN' } });

    expect(next).toHaveBeenCalledWith();
  });

  it('answers 403 to an authenticated USER', async () => {
    const next = await run(requireRole('ADMIN'), { actor: { id: 'user-id', rol: 'USER' } });

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('answers 401 when there is no authenticated user', async () => {
    const next = await run(requireRole('ADMIN'), {});

    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });
});
