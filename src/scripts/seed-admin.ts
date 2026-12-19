import { z } from 'zod';
import { getContainer } from '../config/container';
import { ConflictError } from '../kernel/errors/app-errors';
import { emailField, nombreField, passwordField } from '../modules/users/dtos/user-fields';
import { closeDb } from '../shared/database/db';
import { logger } from '../shared/logger/logger';

/**
 * Creates the first ADMIN from the ADMIN_* variables, so there is someone who can log in
 * and create the rest of the users (POST /users needs an ADMIN).
 * Idempotent: if the email already exists, it does nothing and never overwrites the password.
 */

// Only the seed needs these variables, so they are not part of config/env.ts.
const seedEnvSchema = z.object({
  ADMIN_NAME: nombreField,
  ADMIN_EMAIL: emailField,
  ADMIN_PASSWORD: passwordField,
});

async function seedAdmin(): Promise<void> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Lists the invalid variables, never their values.
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid seed variables: ${problems.join('; ')}`);
  }
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;

  const { users } = await getContainer();
  try {
    const admin = await users.createUser.execute({
      nombre: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      rol: 'ADMIN',
      estatus: 'ACTIVO',
    });
    logger.info('admin created', { id: admin.id });
  } catch (error) {
    if (error instanceof ConflictError) {
      logger.info('admin already exists, nothing to do');
      return;
    }
    throw error;
  }
}

seedAdmin()
  .catch((error: unknown) => {
    logger.error('seed failed', { error: error instanceof Error ? error.message : String(error) });
    process.exitCode = 1;
  })
  .finally(() => closeDb());
