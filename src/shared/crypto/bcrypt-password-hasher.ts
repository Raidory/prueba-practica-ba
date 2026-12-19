import { compare, hash } from 'bcryptjs';
import type { PasswordHasher } from '../../kernel/crypto/password-hasher.port';

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly rounds: number) {}

  /**
   * Hashes the password using bcryptjs.
   * @param plain Password as string
   * @returns Hashed password
   */
  hash(plain: string): Promise<string> {
    return hash(plain, this.rounds);
  }

  /**
   * Compares the received password with the one stored in the DB.
   * @param plain Password as string
   * @param hashed Hashed password from DB
   * @returns Whether the password matches the stored hash.
   */
  compare(plain: string, hashed: string): Promise<boolean> {
    return compare(plain, hashed);
  }
}
