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

export const updateUserSchema = z
  .strictObject({
    nombre: nombreField.optional(),
    email: emailField.optional(),
    telefono: telefonoField.optional(),
    curp: curpField.optional(),
    password: passwordField.optional(),
    rol: rolField.optional(),
    estatus: estatusField.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'at least one field is required');

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
