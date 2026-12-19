import { z } from 'zod';
import {
  curpField,
  emailField,
  estatusField,
  nombreField,
  passwordField,
  rolField,
  telefonoField,
} from './user-fields';

export const createUserSchema = z.strictObject({
  nombre: nombreField,
  email: emailField,
  telefono: telefonoField.optional(),
  curp: curpField.optional(),
  password: passwordField,
  rol: rolField.default('USER'),
  estatus: estatusField.default('ACTIVO'),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
