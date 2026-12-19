import { createApp } from './app';
import { getContainer } from './config/container';
import { env } from './config/env';
import { closeDb } from './shared/database/db';
import { logger } from './shared/logger/logger';

/** Local entry point: a regular HTTP server. On AWS, lambda.ts is used instead. */
async function main(): Promise<void> {
  const app = createApp(await getContainer());
  const server = app.listen(env.PORT, () => {
    logger.info('server started', { port: env.PORT, env: env.NODE_ENV });
  });

  // Stops taking requests, lets the current ones finish, then closes the DB.
  const shutdown = (signal: string) => {
    logger.info('shutting down', { signal });
    server.close(() => {
      closeDb().finally(() => process.exit(0));
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  logger.error('server failed to start', {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
