import { JwtTokenService } from '../modules/auth/adapters/jwt-token.service';
import { AuthenticateUseCase } from '../modules/auth/use-cases/authenticate.use-case';
import { LoginUseCase } from '../modules/auth/use-cases/login.use-case';
import { LogoutUseCase } from '../modules/auth/use-cases/logout.use-case';
import { MongoUserRepository } from '../modules/users/adapters/persistence/mongo-user.repository';
import { ensureUserIndexes } from '../modules/users/adapters/persistence/user.indexes';
import { CreateUserUseCase } from '../modules/users/use-cases/create-user.use-case';
import { DeleteUserUseCase } from '../modules/users/use-cases/delete-user.use-case';
import { GetUserUseCase } from '../modules/users/use-cases/get-user.use-case';
import { ListUsersUseCase } from '../modules/users/use-cases/list-users.use-case';
import { UpdateUserUseCase } from '../modules/users/use-cases/update-user.use-case';
import { AesGcmFieldCipher } from '../shared/crypto/aes-gcm-field-cipher';
import { BcryptPasswordHasher } from '../shared/crypto/bcrypt-password-hasher';
import { HmacBlindIndex } from '../shared/crypto/hmac-blind-index';
import { getDb, pingDb } from '../shared/database/db';
import { env } from './env';
import type { AppDependencies } from './routes';

let containerPromise: Promise<AppDependencies> | undefined;

/** Connects to the DB, makes sure the indexes exist and wires every adapter into the use cases. */
async function buildContainer(): Promise<AppDependencies> {
  const db = await getDb();
  await ensureUserIndexes(db);

  const userRepository = new MongoUserRepository(
    db,
    new AesGcmFieldCipher(env.ENCRYPTION_KEY),
    new HmacBlindIndex(env.EMAIL_HASH_KEY),
  );
  const passwordHasher = new BcryptPasswordHasher(env.BCRYPT_ROUNDS);
  const tokenService = new JwtTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);

  return {
    auth: {
      login: new LoginUseCase(userRepository, passwordHasher, tokenService, env.JWT_EXPIRES_IN),
      logout: new LogoutUseCase(userRepository),
      authenticate: new AuthenticateUseCase(tokenService, userRepository),
    },
    users: {
      createUser: new CreateUserUseCase(userRepository, passwordHasher),
      getUser: new GetUserUseCase(userRepository),
      listUsers: new ListUsersUseCase(userRepository),
      updateUser: new UpdateUserUseCase(userRepository, passwordHasher),
      deleteUser: new DeleteUserUseCase(userRepository),
    },
    checkDb: pingDb,
  };
}

/**
 * Builds the dependencies once and reuses them, like getDb.
 * On Lambda this runs on the cold start only; warm invocations reuse it.
 */
export function getContainer(): Promise<AppDependencies> {
  containerPromise ??= buildContainer().catch((error: unknown) => {
    containerPromise = undefined;
    throw error;
  });
  return containerPromise;
}
