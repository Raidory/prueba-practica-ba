import type { Express } from 'express';
import { authRouter, type AuthUseCases } from '../modules/auth/adapters/http/auth.routes';
import type { UsersUseCases } from '../modules/users/adapters/http/users.controller';
import { usersRouter } from '../modules/users/adapters/http/users.routes';

/** Everything the routes need. Built by the container; tests can pass fakes. */
export type AppDependencies = {
  auth: AuthUseCases;
  users: UsersUseCases;
  /** Whether the database responds. Used by /health. */
  checkDb: () => Promise<boolean>;
};

export function registerRoutes(app: Express, deps: AppDependencies): void {
  app.get('/health', async (_req, res) => {
    const dbUp = await deps.checkDb();
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down' });
  });

  app.use('/auth', authRouter(deps.auth));
  app.use('/users', usersRouter(deps.users, deps.auth.authenticate));
}
