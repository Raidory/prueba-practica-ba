import { z } from 'zod';

/** :id of the routes. A malformed id is a 400, not a 404, so the client knows what is wrong. */
export const userIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id (24 hex characters)'),
});
