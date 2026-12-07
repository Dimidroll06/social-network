/* eslint-disable unicorn/no-null */
import { PasswordHasher } from './password-hasher.service';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('hashes and verifies a password', async () => {
    expect.hasAssertions();

    const hash = await hasher.hash('correct horse battery staple');

    expect(hash).not.toBe('correct horse battery staple');
    await expect(hasher.verify('correct horse battery staple', hash)).resolves.toBe(true);
    await expect(hasher.verify('wrong password', hash)).resolves.toBe(false);
  });

  it('still hashes when the stored hash is missing', async () => {
    expect.hasAssertions();

    await expect(hasher.verify('correct horse battery staple', null)).resolves.toBe(false);
  });
});
