import { createCipheriv, createDecipheriv, randomBytes, type KeyObject } from 'node:crypto';
import type { FieldCipher } from '../../kernel/crypto/field-cipher.port';

const ALGORITHM = 'aes-256-gcm';
/** Recommended IV size for GCM. */
const IV_LENGTH = 12;
/** Full size tag. Shorter tags are easier to forge. */
const AUTH_TAG_LENGTH = 16;
/** Version of the key used to encrypt. Allows key rotation later. */
const KEY_VERSION = 'v1';

/**
 * Encrypts and decrypts values with AES-256-GCM.
 * Also detects if a stored value was modified.
 */
export class AesGcmFieldCipher implements FieldCipher {
  constructor(private readonly key: KeyObject) {}

  /**
   * Encrypts the value with a new random IV each time.
   * @param plaintext Value to encrypt
   * @returns Payload as version:iv:authTag:ciphertext
   */
  encrypt(plaintext: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, { authTagLength: AUTH_TAG_LENGTH });
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return [
      KEY_VERSION,
      iv.toString('base64'),
      authTag.toString('base64'),
      ciphertext.toString('base64'),
    ].join(':');
  }

  /**
   * Decrypts the passed payload.
   * Throws if the format is invalid, the value was modified or the key is wrong.
   * @param payload The current encrypted value
   * @returns Decrypted value as string
   */
  decrypt(payload: string): string {
    const [version, ivBase64, authTagBase64, ciphertextBase64, ...rest] = payload.split(':');

    if (
      version !== KEY_VERSION ||
      ivBase64 === undefined ||
      authTagBase64 === undefined ||
      ciphertextBase64 === undefined ||
      rest.length > 0
    ) {
      throw new Error('Invalid encrypted payload format');
    }

    const iv = Buffer.from(ivBase64, 'base64');
    const authTag = Buffer.from(authTagBase64, 'base64');

    if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
      throw new Error('Invalid encrypted payload format');
    }

    try {
      const decipher = createDecipheriv(ALGORITHM, this.key, iv, {
        authTagLength: AUTH_TAG_LENGTH,
      });
      decipher.setAuthTag(authTag);

      return Buffer.concat([
        decipher.update(Buffer.from(ciphertextBase64, 'base64')),
        decipher.final(),
      ]).toString('utf8');
    } catch (error) {
      throw new Error('Could not decrypt payload', { cause: error });
    }
  }
}
