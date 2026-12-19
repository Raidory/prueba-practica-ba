import { z } from 'zod';
import { ROLES, STATUSES } from '../entities/user.entity';

const CURP_PATTERN =
  /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d$/;

export const nombreField = z.string().trim().min(2).max(100);

export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const telefonoField = z.string().trim().regex(/^\d{10}$/, 'must be exactly 10 digits');

export const curpField = z
  .string()
  .trim()
  .toUpperCase()
  .regex(CURP_PATTERN, 'must be a valid CURP');

export const passwordField = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'must be at most 72 bytes long');

export const rolField = z.enum(ROLES);

export const estatusField = z.enum(STATUSES);
