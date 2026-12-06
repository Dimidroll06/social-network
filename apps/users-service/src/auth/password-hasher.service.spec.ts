/* eslint-disable unicorn/no-null */
import { PasswordHasher } from './password-hasher.service';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('hashes a password with argon2id and verifies it', async () => {
    expect.hasAssertions();

    const hash = await hasher.hash('correct horse battery staple');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(hasher.verify('correct horse battery staple', hash)).resolves.toBe(true);
    await expect(hasher.verify('wrong password', hash)).resolves.toBe(false);
  });

  it('checks a dummy hash when the user has no password', async () => {
    expect.hasAssertions();

    await expect(hasher.verify('any password', null)).resolves.toBe(false);
  });
});
