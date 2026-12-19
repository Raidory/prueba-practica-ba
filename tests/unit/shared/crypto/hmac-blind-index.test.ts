import { createSecretKey, randomBytes } from 'node:crypto';
import { HmacBlindIndex } from '../../../../src/shared/crypto/hmac-blind-index';

const newKey = () => createSecretKey(randomBytes(32));

describe('HmacBlindIndex', () => {
  const key = newKey();
  const blindIndex = new HmacBlindIndex(key);

  it('gives the same hash for the same value and key', () => {
    expect(blindIndex.hash('juan.perez@example.com')).toBe(
      new HmacBlindIndex(key).hash('juan.perez@example.com'),
    );
  });

  it('gives different hashes for different values', () => {
    expect(blindIndex.hash('juan.perez@example.com')).not.toBe(
      blindIndex.hash('ana.lopez@example.com'),
    );
  });

  it('gives a different hash with a different key', () => {
    expect(blindIndex.hash('juan.perez@example.com')).not.toBe(
      new HmacBlindIndex(newKey()).hash('juan.perez@example.com'),
    );
  });

  it('returns 64 hex characters', () => {
    expect(blindIndex.hash('juan.perez@example.com')).toMatch(/^[0-9a-f]{64}$/);
  });
});
