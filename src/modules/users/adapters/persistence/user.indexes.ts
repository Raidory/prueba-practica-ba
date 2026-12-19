import type { Db } from 'mongodb';
import { USERS_COLLECTION, type UserDocument } from './user.document';

/**
 * Creates the indexes of the users collection. Safe to run many times: existing indexes are kept.
 * Only standard index options are used, so they are compatible with Amazon DocumentDB.
 */
export async function ensureUserIndexes(db: Db): Promise<void> {
  await db.collection<UserDocument>(USERS_COLLECTION).createIndexes([
    { key: { emailHash: 1 }, name: 'uniq_emailHash', unique: true },
    { key: { estatus: 1, createdAt: -1 }, name: 'idx_estatus_createdAt' },
  ]);
}
