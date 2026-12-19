import type { ObjectId } from 'mongodb';
import type { Role, Status } from '../../entities/user.entity';

/**
 * Shape of a user as stored in MongoDB.
 * email, telefono and curp hold AES-256-GCM payloads, never plain values.
 */
export type UserDocument = {
  _id: ObjectId;
  nombre: string;
  /** Encrypted email */
  email: string;
  /** HMAC of the normalized email. Used to search and to keep the email unique. */
  emailHash: string;
  /** Encrypted phone */
  telefono?: string;
  /** Encrypted CURP */
  curp?: string;
  passwordHash: string;
  rol: Role;
  estatus: Status;
  /** Missing in documents created before token revocation existed; read as 0. */
  tokenVersion?: number;
  createdAt: Date;
  updatedAt: Date;
};

export const USERS_COLLECTION = 'users';
