import { BcryptPasswordHasher } from '../../../../src/shared/crypto/bcrypt-password-hasher';

// Minimum cost allowed by bcrypt, only to keep tests fast.
const TEST_ROUNDS = 4;

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher(TEST_ROUNDS);

  it('does not return the plain password', async () => {
    const hashed = await hasher.hash('Admin12345');

    expect(hashed).not.toContain('Admin12345');
  });

  it('stores the configured cost in the hash', async () => {
    const hashed = await hasher.hash('Admin12345');

    expect(hashed).toMatch(/^\$2[aby]\$04\$/);
  });

  it('gives a different hash each time for the same password', async () => {
    const first = await hasher.hash('Admin12345');
    const second = await hasher.hash('Admin12345');

    expect(first).not.toBe(second);
  });

  it('matches the right password', async () => {
    const hashed = await hasher.hash('Admin12345');

    await expect(hasher.compare('Admin12345', hashed)).resolves.toBe(true);
  });

  it('does not match a wrong password', async () => {
    const hashed = await hasher.hash('Admin12345');

    await expect(hasher.compare('admin12345', hashed)).resolves.toBe(false);
  });
});
