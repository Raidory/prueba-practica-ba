import { z } from 'zod';
import { estatusField } from './user-fields';

export const listUsersSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  estatus: estatusField.optional(),
});

export type ListUsersDto = z.infer<typeof listUsersSchema>;
