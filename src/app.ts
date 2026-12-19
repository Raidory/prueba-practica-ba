import express, { type Express } from 'express';
import { registerRoutes, type AppDependencies } from './config/routes';
import { errorHandler, notFoundHandler } from './shared/http/middlewares/error-handler.middleware';
import { requestContext } from './shared/http/middlewares/request-context.middleware';

/**
 * Builds the Express app. It does not listen or connect to anything:
 * server.ts (local) and lambda.ts (AWS) decide how it runs.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  // Does not tell the client which framework the API uses.
  app.disable('x-powered-by');
  app.use(requestContext);
  // Small limit: no endpoint needs a big body.
  app.use(express.json({ limit: '10kb' }));

  registerRoutes(app, deps);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
