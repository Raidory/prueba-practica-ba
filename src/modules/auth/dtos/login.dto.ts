import { z } from 'zod';
import { emailField } from '../../users/dtos/user-fields';

export const loginSchema = z.strictObject({
  email: emailField,
  // No password rules on login: a wrong password must just fail as invalid credentials.
  password: z.string().min(1).max(256),
});

export type LoginDto = z.infer<typeof loginSchema>;

export type LoginResultDto = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
};
