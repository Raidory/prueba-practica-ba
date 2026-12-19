import { createHmac, type KeyObject } from 'node:crypto';
import type { BlindIndex } from '../../kernel/crypto/blind-index.port';

/**
 * Creates a fixed hash of a value using a secret key.
 * Used to search emails without decrypting them.
 */
export class HmacBlindIndex implements BlindIndex {
  constructor(private readonly key: KeyObject) {}

  /**
   * Hashes the value. Same value and same key always give the same hash.
   * @param value Normalized value (trimmed and lowercase, in case of emails)
   * @returns Hash as 64 hex characters
   */
  hash(value: string): string {
    return createHmac('sha256', this.key).update(value, 'utf8').digest('hex');
  }
}
