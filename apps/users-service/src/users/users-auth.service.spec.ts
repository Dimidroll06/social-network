/* eslint-disable typescript/unbound-method, unicorn/no-null */
import {
  AUTH_ERROR_CODES,
  type AuthSession,
  PERMISSIONS,
  ROLE_CODES,
} from '@social-network/contracts';
import type { AuthRpcClient } from './auth-rpc.client';
import type { PasswordHasher } from './password-hasher.service';
import { UsersAuthService } from './users-auth.service';
import type { UserRecord, UsersRepository } from './users.repository';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const now = new Date('2026-12-07T00:00:00.000Z');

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
  username: 'alice',
  usernameLower: 'alice',
};

const authSession: AuthSession = {
  permissions: [PERMISSIONS.ProfileRead],
  roles: [ROLE_CODES.User],
  tokens: {
    accessToken: 'access-token',
    expiresIn: 900,
    refreshToken: 'refresh-token',
    tokenType: 'Bearer',
  },
  user: {
    createdAt: now.toISOString(),
    email: user.email,
    id: user.id,
    username: user.username,
  },
};

function createHarness(): {
  auth: jest.Mocked<AuthRpcClient>;
  hasher: jest.Mocked<PasswordHasher>;
  service: UsersAuthService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    create: jest.fn(),
    deleteById: jest.fn(),
    findByEmail: jest.fn(),
    findById: jest.fn(),
    findByUsernameLower: jest.fn(),
    updatePasswordHash: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const hasher = {
    hash: jest.fn(),
    verify: jest.fn(),
  } as unknown as jest.Mocked<PasswordHasher>;
  const auth = {
    issueSession: jest.fn(),
    removeUser: jest.fn(),
    revokeUserSessions: jest.fn(),
  } as unknown as jest.Mocked<AuthRpcClient>;

  return {
    auth,
    hasher,
    service: new UsersAuthService(users, hasher, auth),
    users,
  };
}

describe('UsersAuthService', () => {
  describe('register', () => {
    it('creates identity and asks auth-service for a session with the default role', async () => {
      expect.hasAssertions();

      const { auth, hasher, service, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      users.findByUsernameLower.mockResolvedValue(null);
      hasher.hash.mockResolvedValue('new-password-hash');
      users.create.mockResolvedValue(user);
      auth.issueSession.mockResolvedValue({ data: authSession, ok: true });

      const result = await service.register({
        email: ' Alice@Example.com ',
        password: 'correct horse battery staple',
        username: 'alice',
      });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(users.create).toHaveBeenCalledWith({
        email: 'alice@example.com',
        passwordHash: 'new-password-hash',
        username: 'alice',
        usernameLower: 'alice',
      });
      expect(auth.issueSession).toHaveBeenCalledWith({
        assignDefaultRole: true,
        user: {
          createdAt: now.toISOString(),
          email: user.email,
          id: user.id,
          username: user.username,
        },
      });
    });

    it('rejects a duplicate email', async () => {
      expect.hasAssertions();

      const { service, users } = createHarness();
      users.findByEmail.mockResolvedValue(user);

      const result = await service.register({
        email: 'alice@example.com',
        password: 'correct horse battery staple',
        username: 'alice',
      });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.EmailTaken,
          message: 'Email is already registered',
        },
        ok: false,
      });
    });

    it('removes the identity when auth-service rejects the session', async () => {
      expect.hasAssertions();

      const { auth, hasher, service, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      users.findByUsernameLower.mockResolvedValue(null);
      hasher.hash.mockResolvedValue('new-password-hash');
      users.create.mockResolvedValue(user);
      auth.issueSession.mockResolvedValue({
        error: { code: AUTH_ERROR_CODES.Unauthorized, message: 'User has no assigned role' },
        ok: false,
      });

      const result = await service.register({
        email: 'alice@example.com',
        password: 'correct horse battery staple',
        username: 'alice',
      });

      expect(result.ok).toBe(false);
      expect(auth.removeUser).toHaveBeenCalledWith(userId);
      expect(users.deleteById).toHaveBeenCalledWith(userId);
    });
  });

  describe('login', () => {
    it('rejects an unknown email and still checks the password', async () => {
      expect.hasAssertions();

      const { hasher, service, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      hasher.verify.mockResolvedValue(false);

      const result = await service.login({
        email: 'alice@example.com',
        password: 'wrong-password',
      });

      expect(hasher.verify).toHaveBeenCalledWith('wrong-password', null);
      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.InvalidCredentials,
          message: 'Invalid email or password',
        },
        ok: false,
      });
    });

    it('issues a session for valid credentials', async () => {
      expect.hasAssertions();

      const { auth, hasher, service, users } = createHarness();
      users.findByEmail.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(true);
      auth.issueSession.mockResolvedValue({ data: authSession, ok: true });

      const result = await service.login({
        email: 'ALICE@example.com',
        password: 'correct horse battery staple',
      });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(users.findByEmail).toHaveBeenCalledWith('alice@example.com');
      expect(auth.issueSession).toHaveBeenCalledWith({
        user: {
          createdAt: now.toISOString(),
          email: user.email,
          id: user.id,
          username: user.username,
        },
      });
    });
  });

  describe('changePassword', () => {
    it('updates the hash and revokes sessions in auth-service', async () => {
      expect.hasAssertions();

      const { auth, hasher, service, users } = createHarness();
      users.findById.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(true);
      hasher.hash.mockResolvedValue('new-password-hash');

      const result = await service.changePassword({
        auth: {
          principal: {
            permissions: [PERMISSIONS.ProfileRead],
            roles: [ROLE_CODES.User],
            sessionId: '019a8f5c-0000-7000-8000-000000000002',
            tokenId: '019a8f5c-0000-7000-8000-000000000003',
            userId,
          },
        },
        currentPassword: 'old-password',
        newPassword: 'new-password',
      });

      expect(result).toStrictEqual({ data: { success: true }, ok: true });
      expect(users.updatePasswordHash).toHaveBeenCalledWith(userId, 'new-password-hash');
      expect(auth.revokeUserSessions).toHaveBeenCalledWith(userId);
    });

    it('rejects a wrong current password', async () => {
      expect.hasAssertions();

      const { hasher, service, users } = createHarness();
      users.findById.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(false);

      const result = await service.changePassword({
        auth: {
          principal: {
            permissions: [PERMISSIONS.ProfileRead],
            roles: [ROLE_CODES.User],
            sessionId: '019a8f5c-0000-7000-8000-000000000002',
            tokenId: '019a8f5c-0000-7000-8000-000000000003',
            userId,
          },
        },
        currentPassword: 'wrong-password',
        newPassword: 'new-password',
      });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.CurrentPasswordInvalid,
          message: 'Current password is invalid',
        },
        ok: false,
      });
    });
  });
});
