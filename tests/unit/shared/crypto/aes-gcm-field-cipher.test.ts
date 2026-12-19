import { createSecretKey, randomBytes } from 'node:crypto';
import { AesGcmFieldCipher } from '../../../../src/shared/crypto/aes-gcm-field-cipher';

const newKey = () => createSecretKey(randomBytes(32));

function tamperPart(payload: string, partIndex: number): string {
  const parts = payload.split(':');
  const bytes = Buffer.from(parts[partIndex]!, 'base64');
  bytes[0] = bytes[0]! ^ 1;
  parts[partIndex] = bytes.toString('base64');
  return parts.join(':');
}

describe('AesGcmFieldCipher', () => {
  const cipher = new AesGcmFieldCipher(newKey());

  it('decrypts back to the original value', () => {
    const payload = cipher.encrypt('juan.perez@example.com');

    expect(cipher.decrypt(payload)).toBe('juan.perez@example.com');
  });

  it('keeps accents and special characters', () => {
    const payload = cipher.encrypt('José Ñúñez');

    expect(cipher.decrypt(payload)).toBe('José Ñúñez');
  });

  it('gives a different payload each time for the same value', () => {
    const first = cipher.encrypt('5512345678');
    const second = cipher.encrypt('5512345678');

    expect(first).not.toBe(second);
  });

  it('stores version, 12 bytes IV, 16 bytes auth tag and ciphertext', () => {
    const [version, iv, authTag, ciphertext, ...rest] = cipher.encrypt('GODE900101HDFRRM09').split(':');

    expect(version).toBe('v1');
    expect(Buffer.from(iv!, 'base64')).toHaveLength(12);
    expect(Buffer.from(authTag!, 'base64')).toHaveLength(16);
    expect(ciphertext).toBeTruthy();
    expect(rest).toHaveLength(0);
  });

  it('does not store the plaintext in the payload', () => {
    const payload = cipher.encrypt('juan.perez@example.com');

    expect(payload).not.toContain('juan.perez');
  });

  it.each([
    ['IV', 1],
    ['auth tag', 2],
    ['ciphertext', 3],
  ])('rejects a payload with a modified %s', (_part, partIndex) => {
    const payload = tamperPart(cipher.encrypt('juan.perez@example.com'), partIndex);

    expect(() => cipher.decrypt(payload)).toThrow('Could not decrypt payload');
  });

  it('rejects a truncated auth tag', () => {
    const [version, iv, authTag, ciphertext] = cipher.encrypt('juan.perez@example.com').split(':');
    const shortTag = Buffer.from(authTag!, 'base64').subarray(0, 4).toString('base64');

    expect(() => cipher.decrypt([version, iv, shortTag, ciphertext].join(':'))).toThrow(
      'Invalid encrypted payload format',
    );
  });

  it('cannot decrypt with a different key', () => {
    const payload = cipher.encrypt('juan.perez@example.com');
    const otherCipher = new AesGcmFieldCipher(newKey());

    expect(() => otherCipher.decrypt(payload)).toThrow('Could not decrypt payload');
  });

  it('rejects an unknown key version', () => {
    const payload = cipher.encrypt('juan.perez@example.com').replace(/^v1:/, 'v9:');

    expect(() => cipher.decrypt(payload)).toThrow('Invalid encrypted payload format');
  });

  it.each(['', 'not-encrypted', 'v1:only:three', 'v1:a:b:c:extra'])(
    'rejects a malformed payload: "%s"',
    (payload) => {
      expect(() => cipher.decrypt(payload)).toThrow('Invalid encrypted payload format');
    },
  );
});
