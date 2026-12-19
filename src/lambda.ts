import serverless from 'serverless-http';
import { createApp } from './app';
import { getContainer } from './config/container';

type ServerlessHandler = ReturnType<typeof serverless>;

/**
 * Built on the first invocation (cold start) and kept in module scope, so warm invocations
 * reuse the app, the dependencies and the DB connection.
 */
let handlerPromise: Promise<ServerlessHandler> | undefined;

function getHandler(): Promise<ServerlessHandler> {
  handlerPromise ??= getContainer()
    .then((deps) => serverless(createApp(deps)))
    .catch((error: unknown) => {
      // Not cached on failure, so the next invocation retries.
      handlerPromise = undefined;
      throw error;
    });
  return handlerPromise;
}

/** AWS Lambda entry point, behind API Gateway. Locally, server.ts is used instead. */
export const handler = async (
  event: Parameters<ServerlessHandler>[0],
  context: Parameters<ServerlessHandler>[1] & { callbackWaitsForEmptyEventLoop?: boolean },
) => {
  // The open Mongo connection keeps the event loop busy; without this the Lambda
  // would wait for it to close and never answer.
  context.callbackWaitsForEmptyEventLoop = false;
  const serverlessHandler = await getHandler();
  return serverlessHandler(event, context);
};
