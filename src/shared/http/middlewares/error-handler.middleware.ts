import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, type ErrorCode } from '../../../kernel/errors/app-errors';
import { logger } from '../../logger/logger';
import type { ErrorResponse } from '../contracts';

/** HTTP status of each app error. Kept here so the kernel does not know about HTTP. */
const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
};

/** Errors thrown by express.json() carry a type and a status. */
function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { type?: unknown }).type === 'string' &&
    typeof (error as { status?: unknown }).status === 'number'
  );
}

/** Answers 404 for any route that does not exist. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  const body: ErrorResponse = { code: 404, error: 'NOT_FOUND', message: 'Route not found' };
  res.status(404).json(body);
};

/**
 * Turns every error into an ErrorResponse.
 * Expected errors keep their message; anything else is a generic 500, and its message
 * only goes to the logs, never to the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    const status = STATUS_BY_CODE[error.code];
    const body: ErrorResponse = { code: status, error: error.code, message: error.message };
    if ('details' in error && Array.isArray(error.details) && error.details.length > 0) {
      body.details = error.details;
    }
    res.status(status).json(body);
    return;
  }

  if (isBodyParserError(error) && error.status < 500) {
    const message =
      error.type === 'entity.too.large' ? 'Request body is too large' : 'Malformed JSON body';
    const body: ErrorResponse = { code: error.status, error: 'VALIDATION_ERROR', message };
    res.status(error.status).json(body);
    return;
  }

  // Only the error type and its message: no stack trace and no request data in the logs.
  // The correlationId of the log line links it to the request.
  logger.error('unexpected error', {
    name: error instanceof Error ? error.name : typeof error,
    error: error instanceof Error ? error.message : String(error),
  });
  const body: ErrorResponse = {
    code: 500,
    error: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred',
  };
  res.status(500).json(body);
};
