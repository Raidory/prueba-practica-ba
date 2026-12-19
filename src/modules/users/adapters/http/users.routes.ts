import { Router } from 'express';
import { authenticate, requireRole } from '../../../auth/adapters/http/auth.middlewares';
import type { AuthenticateUseCase } from '../../../auth/use-cases/authenticate.use-case';
import { UsersController, type UsersUseCases } from './users.controller';

/**
 * Every route needs a token. Role-only rules live here (requireRole);
 * "ADMIN or the same user" is checked in the use case, because it depends on the id.
 */
export function usersRouter(useCases: UsersUseCases, authenticateUseCase: AuthenticateUseCase): Router {
  const controller = new UsersController(useCases);
  const router = Router();

  router.use(authenticate(authenticateUseCase));

  router.post('/', requireRole('ADMIN'), controller.create);
  router.get('/', requireRole('ADMIN'), controller.list);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', requireRole('ADMIN'), controller.remove);

  return router;
}
