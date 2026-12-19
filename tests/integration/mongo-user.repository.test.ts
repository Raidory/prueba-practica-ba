import assert from 'node:assert/strict';
import { createSecretKey, randomBytes } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import { MongoClient, type Db } from 'mongodb';
import { ConflictError } from '../../src/kernel/errors/app-errors';
import { MongoUserRepository } from '../../src/modules/users/adapters/persistence/mongo-user.repository';
import { USERS_COLLECTION } from '../../src/modules/users/adapters/persistence/user.document';
import { ensureUserIndexes } from '../../src/modules/users/adapters/persistence/user.indexes';
import type { NewUser } from '../../src/modules/users/use-cases/ports/user.repository.port';
import { AesGcmFieldCipher } from '../../src/shared/crypto/aes-gcm-field-cipher';
import { HmacBlindIndex } from '../../src/shared/crypto/hmac-blind-index';

// Runs with node:test instead of Jest: the Jest sandbox breaks the MongoDB driver handshake.
// Needs a running MongoDB (docker compose up -d) and MONGODB_URI (loaded from .env by the npm script).

const TEST_DB = 'users_integration_test';

const newUser = (overrides: Partial<NewUser> = {}): NewUser => ({
  nombre: 'Juan Pérez',
  email: 'juan@example.com',
  telefono: '5512345678',
  curp: 'GODE900101HDFRRM09',
  passwordHash: 'hashed',
  rol: 'USER',
  estatus: 'ACTIVO',
  ...overrides,
});

describe('MongoUserRepository (integration)', () => {
  let client: MongoClient;
  let db: Db;
  let repository: MongoUserRepository;

  before(async () => {
    client = new MongoClient(process.env.MONGODB_URI ?? '', { serverSelectionTimeoutMS: 5_000 });
    await client.connect();
    db = client.db(TEST_DB);
  });

  beforeEach(async () => {
    await db.dropDatabase();
    await ensureUserIndexes(db);
    repository = new MongoUserRepository(
      db,
      new AesGcmFieldCipher(createSecretKey(randomBytes(32))),
      new HmacBlindIndex(createSecretKey(randomBytes(32))),
    );
  });

  after(async () => {
    await db?.dropDatabase();
    await client?.close();
  });

  it('stores email, telefono and curp encrypted', async () => {
    const user = await repository.create(newUser());

    const raw = await db.collection(USERS_COLLECTION).findOne({});
    const stored = JSON.stringify(raw);
    assert.ok(!stored.includes('juan@example.com'));
    assert.ok(!stored.includes('5512345678'));
    assert.ok(!stored.includes('GODE900101HDFRRM09'));
    assert.match(String(raw?.['email']), /^v1:/);

    assert.equal(user.email, 'juan@example.com');
    assert.equal(user.telefono, '5512345678');
    assert.equal(user.curp, 'GODE900101HDFRRM09');
  });

  it('finds a user by email through the email hash', async () => {
    const created = await repository.create(newUser());

    const found = await repository.findByEmail('juan@example.com');

    assert.equal(found?.id, created.id);
  });

  it('rejects a duplicated email through the unique index', async () => {
    await repository.create(newUser());

    await assert.rejects(repository.create(newUser({ nombre: 'Otro' })), ConflictError);
  });

  it('updates the email hash when the email changes', async () => {
    const created = await repository.create(newUser());

    await repository.update(created.id, { email: 'nuevo@example.com' });

    assert.equal(await repository.findByEmail('juan@example.com'), null);
    assert.equal((await repository.findByEmail('nuevo@example.com'))?.id, created.id);
  });

  it('paginates and filters by estatus', async () => {
    for (let i = 0; i < 3; i++) {
      await repository.create(newUser({ email: `activo${i}@example.com` }));
    }
    await repository.create(newUser({ email: 'inactivo@example.com', estatus: 'INACTIVO' }));

    const page = await repository.findMany({ page: 2, limit: 2 });
    const inactive = await repository.findMany({ page: 1, limit: 10, estatus: 'INACTIVO' });

    assert.equal(page.total, 4);
    assert.equal(page.entities.length, 2);
    assert.equal(inactive.total, 1);
  });

  it('starts tokenVersion at 0 and increments it when revoking', async () => {
    const created = await repository.create(newUser());

    await repository.revokeTokens(created.id);

    assert.equal(created.tokenVersion, 0);
    assert.equal((await repository.findById(created.id))?.tokenVersion, 1);
  });

  it('returns null for an invalid or missing id', async () => {
    assert.equal(await repository.findById('not-an-object-id'), null);
    assert.equal(await repository.findById('64b7f0c2a1b2c3d4e5f60718'), null);
  });
});
