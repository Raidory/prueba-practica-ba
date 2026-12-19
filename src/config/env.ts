import { createSecretKey } from 'node:crypto';
// Validation library. Checks data at runtime and infers its TS type from the same schema.
import { z } from 'zod';

/**
 * Schema for 256-bit keys stored as base64 in the environment.
 * Checks the text is valid base64 and decodes to exactly 32 bytes (AES-256 key size),
 * then turns it into a KeyObject so the raw bytes are never printed if the key is logged.
 */
const base64Key32 = z
  .base64({ abort: true })
  .refine((value) => Buffer.from(value, 'base64').length === 32, {
    message: 'must decode to exactly 32 bytes',
  })
  .transform((value) => createSecretKey(Buffer.from(value, 'base64')));

/**
 * Describes and validates the variables needed from process.env.
 * Values, types, format and defaults.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters long'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'must be a number followed by s, m, h or d (e.g. 15m, 1h)'),
  ENCRYPTION_KEY: base64Key32,
  EMAIL_HASH_KEY: base64Key32,
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(10),
});

/**
 * Readonly type inferred from schema.
 * Always in sync with the validation rules.
 */
export type Env = Readonly<z.infer<typeof envSchema>>;

/**
 * Validates process.env against envSchema at startup (only once).
 * Throws errors so a Lambda init failure is reported.
 * Only variable names and reasons are reported, never values, to avoid leaking secrets.
 * @returns validated config. It is frozen, so it cannot be modified at runtime.
 */
function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return Object.freeze(result.data);
}

/**
 * Single source of configuration, evaluated once on first import. Do not read process.env elsewhere.
 */
export const env: Env = loadEnv();
