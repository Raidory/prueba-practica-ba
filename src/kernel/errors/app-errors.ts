/** List of supported error codes. Any other error will be presented as 500. */
export type ErrorCode = 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT';

/** One invalid field and the reason. Filled from Zod errors in the validation middleware. */
export interface ValidationIssue {
  field: string;
  message: string;
}

/**
 * Base class for the expected errors of the app.
 * It cannot be instanced, so every error must be one of the subclasses below.
 */
export abstract class AppError extends Error {
  /** Each subclass sets its own value. Readonly, so it cannot be changed once the error is created. */
  abstract readonly code: ErrorCode;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    // Shows the real class name (e.g. NotFoundError) instead of "Error" in logs.
    this.name = new.target.name;
  }
}

/**
 * Invalid request data.
 * details lists every invalid field.
 */
export class ValidationError extends AppError {
  readonly code = 'VALIDATION_ERROR';

  constructor(
    message = 'Invalid request data',
    readonly details: ValidationIssue[] = [],
  ) {
    super(message);
  }
}

/**
 * Missing, invalid or expired token, or wrong credentials.
 * On login, use the same message whether the email or the password is wrong.
 */
export class UnauthorizedError extends AppError {
  readonly code = 'UNAUTHORIZED';

  constructor(message = 'Authentication required') {
    super(message);
  }
}

/** Authenticated, but not allowed (e.g. a USER changing its own role). */
export class ForbiddenError extends AppError {
  readonly code = 'FORBIDDEN';

  constructor(message = 'You do not have permission to perform this action') {
    super(message);
  }
}

/** The requested resource does not exist. */
export class NotFoundError extends AppError {
  readonly code = 'NOT_FOUND';

  constructor(message = 'Resource not found') {
    super(message);
  }
}

/** The resource already exists (e.g. an email already registered). */
export class ConflictError extends AppError {
  readonly code = 'CONFLICT';

  constructor(message = 'Resource already exists') {
    super(message);
  }
}
