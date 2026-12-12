/* eslint-disable eslint/sort-keys, typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import type { AuthRpcClient } from './auth-rpc.client';
import { IdentityChangeService } from './identity-change.service';
import type { PasswordHasher } from './password-hasher.service';
import type { UserRecord, UsersRepository } from './users.repository';

const now = new Date('2026-12-07T00:00:00.000Z');
const userId = '019a8f5c-0000-7000-8000-000000000001';

const user: UserRecord = {
  bio: null,
  bioVisibility: 'everyone',
  birthday: null,
  birthdayVisibility: 'friends',
  createdAt: now,
  displayName: null,
  displayNameVisibility: 'everyone',
  email: 'alice@example.com',
  followListsVisibility: 'everyone',
  followersCount: 0,
  followingCount: 0,
  id: userId,
  isPrivate: false,
  passwordHash: 'password-hash',
  updatedAt: now,
  username: 'Alice',
  usernameLower: 'alice',
};

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000002',
    tokenId: '019a8f5c-0000-7000-8000-000000000003',
    userId,
  },
};

const session = {
  permissions: [PERMISSIONS.ProfileRead],
  roles: [ROLE_CODES.User],
  tokens: {
    accessToken: 'access',
    expiresIn: 900,
    refreshToken: 'refresh',
    tokenType: 'Bearer' as const,
  },
  user: {
    createdAt: now.toISOString(),
    email: 'alice@example.com',
    id: userId,
    username: 'Alice',
  },
};

function createHarness(): {
  auth: jest.Mocked<AuthRpcClient>;
  hasher: jest.Mocked<PasswordHasher>;
  service: IdentityChangeService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    findById: jest.fn(),
    findByEmail: jest.fn(),
    findByUsernameLower: jest.fn(),
    updateIdentity: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const hasher = { verify: jest.fn() } as unknown as jest.Mocked<PasswordHasher>;
  const authClient = {
    issueSession: jest.fn(),
    revokeUserSessions: jest.fn(),
  } as unknown as jest.Mocked<AuthRpcClient>;

  return {
    auth: authClient,
    hasher,
    service: new IdentityChangeService(users, hasher, authClient),
    users,
  };
}

describe('IdentityChangeService', () => {
  it('updates identity, revokes old sessions and issues a new one', async () => {
    expect.hasAssertions();

    const { auth: authClient, hasher, service, users } = createHarness();
    const updated = {
      ...user,
      email: 'new@example.com',
      username: 'AliceNew',
      usernameLower: 'alicenew',
    };
    users.findById.mockResolvedValue(user);
    hasher.verify.mockResolvedValue(true);
    users.findByEmail.mockResolvedValue(null);
    users.findByUsernameLower.mockResolvedValue(null);
    users.updateIdentity.mockResolvedValue(updated);
    authClient.revokeUserSessions.mockResolvedValue();
    authClient.issueSession.mockResolvedValue({ data: session, ok: true });

    const result = await service.changeIdentity({
      auth,
      currentPassword: 'correct horse battery staple',
      email: ' New@Example.com ',
      username: 'AliceNew',
    });

    expect(users.updateIdentity).toHaveBeenCalledWith(userId, {
      email: 'new@example.com',
      username: 'AliceNew',
      usernameLower: 'alicenew',
    });
    expect(authClient.revokeUserSessions).toHaveBeenCalledWith(userId);
    expect(authClient.issueSession).toHaveBeenCalledWith({
      user: {
        createdAt: now.toISOString(),
        email: 'new@example.com',
        id: userId,
        username: 'AliceNew',
      },
    });
    expect(result).toStrictEqual({ data: session, ok: true });
  });

  it('rejects a wrong current password', async () => {
    expect.hasAssertions();

    const { hasher, service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    hasher.verify.mockResolvedValue(false);

    await expect(
      service.changeIdentity({ auth, currentPassword: 'wrong', username: 'alice2' }),
    ).resolves.toStrictEqual({
      error: { code: 'auth.current_password_invalid', message: 'Current password is invalid' },
      ok: false,
    });
  });

  it('rejects a taken email', async () => {
    expect.hasAssertions();

    const { hasher, service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    hasher.verify.mockResolvedValue(true);
    users.findByEmail.mockResolvedValue({ ...user, id: 'other' });

    await expect(
      service.changeIdentity({ auth, currentPassword: 'password', email: 'taken@example.com' }),
    ).resolves.toMatchObject({ error: { code: 'auth.email_taken' }, ok: false });
  });

  it('checks usernames case-insensitively', async () => {
    expect.hasAssertions();

    const { hasher, service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    hasher.verify.mockResolvedValue(true);
    users.findByUsernameLower.mockResolvedValue({ ...user, id: 'other' });

    await expect(
      service.changeIdentity({ auth, currentPassword: 'password', username: 'ALICE2' }),
    ).resolves.toMatchObject({ error: { code: 'auth.username_taken' }, ok: false });
    expect(users.findByUsernameLower).toHaveBeenCalledWith('alice2');
  });

  it('maps a username unique constraint error', async () => {
    expect.hasAssertions();

    const { hasher, service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    hasher.verify.mockResolvedValue(true);
    users.findByUsernameLower.mockResolvedValue(null);
    users.updateIdentity.mockRejectedValue({ code: 'P2002', meta: { target: ['username_lower'] } });

    await expect(
      service.changeIdentity({ auth, currentPassword: 'password', username: 'alice2' }),
    ).resolves.toMatchObject({ error: { code: 'auth.username_taken' }, ok: false });
  });
});
