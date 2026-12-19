import { Router, type Request, type Response } from 'express';
import type { GenericResponse } from '../../../../shared/http/contracts';
import { validate } from '../../../../shared/http/validate';
import { loginSchema, type LoginResultDto } from '../../dtos/login.dto';
import type { AuthenticateUseCase } from '../../use-cases/authenticate.use-case';
import type { LoginUseCase } from '../../use-cases/login.use-case';
import type { LogoutUseCase } from '../../use-cases/logout.use-case';
import { authenticate, getActor } from './auth.middlewares';

export type AuthUseCases = {
  login: LoginUseCase;
  logout: LogoutUseCase;
  authenticate: AuthenticateUseCase;
};

/** /auth/login is public; /auth/logout needs a token. */
export function authRouter(useCases: AuthUseCases): Router {
  const router = Router();

  router.post('/login', async (req: Request, res: Response<GenericResponse<LoginResultDto>>) => {
    const credentials = validate(loginSchema, req.body);
    const result = await useCases.login.execute(credentials);
    res.json({ entity: result, message: 'Login successful' });
  });

  router.post(
    '/logout',
    authenticate(useCases.authenticate),
    async (req: Request, res: Response<GenericResponse<never>>) => {
      await useCases.logout.execute(getActor(req));
      res.json({ message: 'All sessions closed' });
    },
  );

  return router;
}
