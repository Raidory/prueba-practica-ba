import type { z } from 'zod';
import { ValidationError } from '../../kernel/errors/app-errors';

/**
 * Parses the input with the schema and returns the typed result.
 * If it fails, throws a ValidationError (400) that lists every invalid field.
 */
export function validate<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      'Invalid request data',
      result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      })),
    );
  }
  return result.data;
}
