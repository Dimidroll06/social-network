/* eslint-disable unicorn/no-null */
import { usersContract, UsersPatterns } from '@social-network/contracts';
import { IdentityController } from './identity.controller';
import type { UsersRepository } from './users.repository';

const user = {
  createdAt: new Date('2026-12-07T00:00:00.000Z'),
  email: 'alice@example.com',
  id: '019a8f5c-0000-7000-8000-000000000001',
  passwordHash: 'password-hash',
  updatedAt: new Date('2026-12-07T00:00:00.000Z'),
  username: 'alice',
};

function createController(findById: jest.Mock): IdentityController {
  return new IdentityController({ findById } as unknown as UsersRepository);
}

describe('IdentityController', () => {
  it('returns a contract-compatible public user', async () => {
    expect.hasAssertions();

    const controller = createController(jest.fn().mockResolvedValue(user));
    const response = await controller.findById({ id: user.id });

    expect(usersContract[UsersPatterns.IdentityFindById].response.parse(response)).toStrictEqual({
      data: {
        createdAt: user.createdAt.toISOString(),
        email: user.email,
        id: user.id,
        username: user.username,
      },
      ok: true,
    });
    expect(response).not.toHaveProperty('data.passwordHash');
  });

  it('returns not_found for a missing user', async () => {
    expect.hasAssertions();

    const controller = createController(jest.fn().mockResolvedValue(null));
    const response = await controller.findById({ id: user.id });

    expect(response).toStrictEqual({
      error: { code: 'not_found', message: 'User is not found' },
      ok: false,
    });
  });
});
