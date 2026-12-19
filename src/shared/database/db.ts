import { MongoClient, type Db } from 'mongodb';
import { env } from '../../config/env';

// Module-level state. The connection is created once and reused.
let client: MongoClient | undefined;
let dbPromise: Promise<Db> | undefined;

/**
 * Creates a new pool client using the declared configuration.
 * On failure, resets the state so the next call retries, and throws a generic error.
 * @returns The database from the URI, ready to use.
 */
async function connect(): Promise<Db> {
  const newClient = new MongoClient(env.MONGODB_URI, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5_000,
  });
  client = newClient;

  try {
    await newClient.connect();
    return newClient.db();
  } catch (error) {
    client = undefined;
    dbPromise = undefined;
    await newClient.close().catch(() => undefined);
    throw new Error('Could not connect to the database', { cause: error });
  }
}

/**
 * Initializes the DB connection or returns the DB already connected (does not repeat the process)
 * @returns A promise with the database.
 */
export function getDb(): Promise<Db> {
  dbPromise ??= connect();
  return dbPromise;
}

/**
 * Pings the DB to check the connection status
 * @returns Whether the DB responds. Never throws
 */
export async function pingDb(): Promise<boolean> {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Cleans state, closes the connection with the DB.
 * Only for shutdown and tests, never per request.
 */
export async function closeDb(): Promise<void> {
  const current = client;
  client = undefined;
  dbPromise = undefined;
  await current?.close();
}
