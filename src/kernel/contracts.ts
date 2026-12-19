/**
 * Used for providing the base structure of an use-case file.
 * It requires a constructor including its ports (repositories, ciphers, etc.)
 * @example constructor(private readonly repository: UserRepository)
 */
export interface UseCase<TIn, TOut> {
  /**
   * Runs the business rule of the use-case
   * @param payload Expected element by the use-case. Use void when it needs none.
   */
  execute(payload: TIn): Promise<TOut>;
}

/**
 * Used as body of a request that will be sent to an use-case that returns a paginated consult
 */
export type PaginatedConsult = {
  /**
   * Represents the page that will be returned as response, starting at 1
   */
  page: number;
  /**
   * The amount of elements that will be displayed
   */
  limit: number;
};

/**
 * Used as the result of an use-case that returns a paginated consult
 */
export type PaginatedResult<T> = {
  /**
   * Elements of the requested page
   */
  entities: T[];
  /**
   * Amount of elements that match the consult, in all pages
   */
  total: number;
};
