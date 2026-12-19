import { MongoServerError, ObjectId, type Collection, type Db, type Filter } from 'mongodb';
import type { PaginatedResult } from '../../../../kernel/contracts';
import type { BlindIndex } from '../../../../kernel/crypto/blind-index.port';
import type { FieldCipher } from '../../../../kernel/crypto/field-cipher.port';
import { ConflictError } from '../../../../kernel/errors/app-errors';
import type { User } from '../../entities/user.entity';
import type {
  NewUser,
  UserChanges,
  UserListFilter,
  UserRepository,
} from '../../use-cases/ports/user.repository.port';
import { USERS_COLLECTION, type UserDocument } from './user.document';

/** MongoDB error code for a duplicated value in a unique index. */
const DUPLICATE_KEY_ERROR = 11000;

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

/**
 * UserRepository backed by MongoDB.
 * Encrypts email, telefono and curp before saving them and decrypts them when reading.
 */
export class MongoUserRepository implements UserRepository {
  private readonly collection: Collection<UserDocument>;

  constructor(
    db: Db,
    private readonly cipher: FieldCipher,
    private readonly blindIndex: BlindIndex,
  ) {
    this.collection = db.collection<UserDocument>(USERS_COLLECTION);
  }

  async create(data: NewUser): Promise<User> {
    const now = new Date();
    const document: UserDocument = {
      _id: new ObjectId(),
      nombre: data.nombre,
      email: this.cipher.encrypt(data.email),
      emailHash: this.blindIndex.hash(data.email),
      passwordHash: data.passwordHash,
      rol: data.rol,
      estatus: data.estatus,
      tokenVersion: 0,
      createdAt: now,
      updatedAt: now,
    };
    if (data.telefono !== undefined) document.telefono = this.cipher.encrypt(data.telefono);
    if (data.curp !== undefined) document.curp = this.cipher.encrypt(data.curp);

    try {
      await this.collection.insertOne(document);
    } catch (error) {
      throw this.toConflictIfDuplicated(error);
    }

    return this.toEntity(document);
  }

  async findById(id: string): Promise<User | null> {
    if (!OBJECT_ID_PATTERN.test(id)) {
      return null;
    }
    const document = await this.collection.findOne({ _id: new ObjectId(id) });
    return document ? this.toEntity(document) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const document = await this.collection.findOne({ emailHash: this.blindIndex.hash(email) });
    return document ? this.toEntity(document) : null;
  }

  async findMany({ page, limit, estatus }: UserListFilter): Promise<PaginatedResult<User>> {
    const filter: Filter<UserDocument> = estatus ? { estatus } : {};

    const [documents, total] = await Promise.all([
      this.collection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filter),
    ]);

    return { entities: documents.map((document) => this.toEntity(document)), total };
  }

  async update(id: string, changes: UserChanges): Promise<User | null> {
    if (!OBJECT_ID_PATTERN.test(id)) {
      return null;
    }

    const set: Partial<UserDocument> = { updatedAt: new Date() };
    if (changes.nombre !== undefined) set.nombre = changes.nombre;
    if (changes.email !== undefined) {
      set.email = this.cipher.encrypt(changes.email);
      set.emailHash = this.blindIndex.hash(changes.email);
    }
    if (changes.telefono !== undefined) set.telefono = this.cipher.encrypt(changes.telefono);
    if (changes.curp !== undefined) set.curp = this.cipher.encrypt(changes.curp);
    if (changes.passwordHash !== undefined) set.passwordHash = changes.passwordHash;
    if (changes.rol !== undefined) set.rol = changes.rol;
    if (changes.estatus !== undefined) set.estatus = changes.estatus;

    try {
      const document = await this.collection.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: set },
        { returnDocument: 'after' },
      );
      return document ? this.toEntity(document) : null;
    } catch (error) {
      throw this.toConflictIfDuplicated(error);
    }
  }

  async revokeTokens(id: string): Promise<void> {
    if (!OBJECT_ID_PATTERN.test(id)) {
      return;
    }
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $inc: { tokenVersion: 1 }, $set: { updatedAt: new Date() } },
    );
  }

  /** Turns a document into the domain entity, decrypting the protected fields. */
  private toEntity(document: UserDocument): User {
    const user: User = {
      id: document._id.toHexString(),
      nombre: document.nombre,
      email: this.cipher.decrypt(document.email),
      passwordHash: document.passwordHash,
      rol: document.rol,
      estatus: document.estatus,
      tokenVersion: document.tokenVersion ?? 0,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
    if (document.telefono !== undefined) user.telefono = this.cipher.decrypt(document.telefono);
    if (document.curp !== undefined) user.curp = this.cipher.decrypt(document.curp);
    return user;
  }

  /** The unique index on emailHash is the real guarantee when two requests arrive at once. */
  private toConflictIfDuplicated(error: unknown): unknown {
    if (error instanceof MongoServerError && error.code === DUPLICATE_KEY_ERROR) {
      return new ConflictError('Email already registered');
    }
    return error;
  }
}
