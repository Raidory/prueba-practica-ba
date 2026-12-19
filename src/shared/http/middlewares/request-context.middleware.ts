import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { logger, runWithCorrelationId } from '../../logger/logger';

const CORRELATION_HEADER = 'x-correlation-id';

/** Only short ids with safe characters are reused, so nobody can inject text into the logs. */
const SAFE_ID_PATTERN = /^[\w-]{1,100}$/;

/**
 * Gives each request a correlation id (reuses the one the client sends, if valid),
 * returns it in the response and logs one line when the response is sent.
 */
export const requestContext: RequestHandler = (req, res, next) => {
  const received = req.header(CORRELATION_HEADER);
  const correlationId = received && SAFE_ID_PATTERN.test(received) ? received : randomUUID();
  const startedAt = process.hrtime.bigint();

  res.setHeader(CORRELATION_HEADER, correlationId);

  runWithCorrelationId(correlationId, () => {
    res.on('finish', () => {
      logger.info('request completed', {
        method: req.method,
        // path, not originalUrl: the query string is left out of the logs.
        path: req.path,
        status: res.statusCode,
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
      });
    });
    next();
  });
};
