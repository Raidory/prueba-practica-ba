// String union instead of a TS enum. See README, Design decisions
export const ROLES = ['ADMIN', 'USER'] as const;
export type Role = (typeof ROLES)[number];

// Same decision as ROLES
export const STATUSES = ['ACTIVO', 'INACTIVO'] as const;
export type Status = (typeof STATUSES)[number];

export type User = {
  id: string;
  nombre: string;
  email: string;
  telefono?: string;
  curp?: string;
  passwordHash: string;
  rol: Role;
  estatus: Status;
  /** Goes inside every access token. Incrementing it revokes all the tokens of the user. */
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

export type UserActor = Pick<User, 'id' | 'rol'>;
