import type { ErrorCode, ValidationIssue } from '../../kernel/errors/app-errors';

/**
 * Used as the main body of a response that will be returned
 */
export type GenericResponse<T> = {
  /**
   * Used when you need to send a unique element as response
   */
  entity?: T;
  /**
   * Used when you need to send multiple elements as response
   */
  entities?: T[];
  /**
   * Used usually when you return a list of elements in a paginated consult
   */
  total?: number;
  /**
   * Page returned in a paginated consult
   */
  page?: number;
  /**
   * Amount of elements per page in a paginated consult
   */
  limit?: number;
  /**
   * Must be used always. Must contain the status message of the response defined by the dev
   */
  message: string;
};

/**
 * Used as main body of a response that will be sent when error occurs
 */
export type ErrorResponse = {
  /**
   * HTTP code of the response
   */
  code: number;
  /**
   * App error code (e.g. NOT_FOUND). INTERNAL_ERROR for unexpected errors.
   */
  error: ErrorCode | 'INTERNAL_ERROR';
  /**
   * Describes briefly what went wrong
   */
  message: string;
  /**
   * Invalid fields, only for validation errors
   */
  details?: ValidationIssue[];
};
