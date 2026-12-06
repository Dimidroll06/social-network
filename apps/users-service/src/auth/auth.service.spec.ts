/* eslint-disable eslint/max-lines, eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null, unicorn/no-useless-undefined */
import { AuthTokenError } from '@social-network/auth';
import {
  AUTH_ERROR_CODES,
  type AuthSession,
  PERMISSIONS,
  ROLE_CODES,
} from '@social-network/contracts';
import type { UserWithAuthorization } from '../users/users.repository';
import { AuthService } from './auth.service';
import type { PasswordHasher } from './password-hasher.service';
import type { RefreshTokenStore } from './refresh-token.store';
import type { TokenService } from './token.service';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const sessionId = '019a8f5c-0000-7000-8000-000000000002';
const refreshTokenId = '019a8f5c-0000-7000-8000-000000000003';
const now = Math.floor(Date.now() / 1000);

const user: UserWithAuthorization = {
  authorization: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
  },
  createdAt: new Date('2026-12-06T00:00:00.000Z'),
  email: 'alice@example.com',
  id: userId,
  passwordHash: 'password-hash',
  updatedAt: new Date('2026-12-06T00:00:00.000Z'),
  username: 'alice',
};

const authSession: AuthSession = {
  permissions: user.authorization.permissions,
  roles: user.authorization.roles,
  tokens: {
    accessToken: 'access-token',
    expiresIn: 900,
    refreshToken: 'refresh-token',
    tokenType: 'Bearer',
  },
  user: {
    createdAt: user.createdAt.toISOString(),
    email: user.email,
    id: user.id,
    username: user.username,
  },
};

function createHarness(): {
  auth: AuthService;
  hasher: jest.Mocked<PasswordHasher>;
  refreshTokens: jest.Mocked<RefreshTokenStore>;
  tokens: jest.Mocked<TokenService>;
  users: {
    create: jest.Mock;
    findByEmail: jest.Mock;
    findById: jest.Mock;
    findByUsername: jest.Mock;
    updatePasswordHash: jest.Mock;
  };
} {
  const users = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findById: jest.fn(),
    findByUsername: jest.fn(),
    updatePasswordHash: jest.fn(),
  };
  const hasher = {
    hash: jest.fn(),
    verify: jest.fn(),
  } as unknown as jest.Mocked<PasswordHasher>;
  const tokens = {
    accessTtlSeconds: 900,
    issueSession: jest.fn(),
    refreshTtlSeconds: 604_800,
    verifyRefreshToken: jest.fn(),
  } as unknown as jest.Mocked<TokenService>;
  const refreshTokens = {
    consume: jest.fn(),
    denyAccessToken: jest.fn(),
    revoke: jest.fn(),
    revokeAccessTokensForUser: jest.fn(),
    revokeAllForUser: jest.fn(),
    save: jest.fn(),
  } as unknown as jest.Mocked<RefreshTokenStore>;

  return {
    auth: new AuthService(
      users as unknown as ConstructorParameters<typeof AuthService>[0],
      hasher,
      tokens,
      refreshTokens,
    ),
    hasher,
    refreshTokens,
    tokens,
    users,
  };
}

describe('AuthService', () => {
  describe('register', () => {
    it('creates a user with the default role and issues a session', async () => {
      expect.hasAssertions();

      const { auth, hasher, refreshTokens, tokens, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      users.findByUsername.mockResolvedValue(null);
      hasher.hash.mockResolvedValue('new-password-hash');
      users.create.mockResolvedValue(user);
      tokens.issueSession.mockReturnValue({
        refreshTokenId,
        session: authSession,
        sessionId,
      });
      refreshTokens.save.mockResolvedValue(undefined);

      const result = await auth.register({
        email: ' Alice@Example.com ',
        password: 'correct horse battery staple',
        username: 'alice',
      });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(users.create).toHaveBeenCalledWith({
        email: 'alice@example.com',
        passwordHash: 'new-password-hash',
        roleCode: ROLE_CODES.User,
        username: 'alice',
      });
      expect(refreshTokens.save).toHaveBeenCalledWith({
        sessionId,
        tokenId: refreshTokenId,
        ttlSeconds: 604_800,
        userId,
      });
    });

    it('rejects a duplicate email', async () => {
      expect.hasAssertions();

      const { auth, users } = createHarness();
      users.findByEmail.mockResolvedValue(user);

      const result = await auth.register({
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

    it('rejects a duplicate username', async () => {
      expect.hasAssertions();

      const { auth, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      users.findByUsername.mockResolvedValue(user);

      const result = await auth.register({
        email: 'alice@example.com',
        password: 'correct horse battery staple',
        username: 'alice',
      });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.UsernameTaken,
          message: 'Username is already taken',
        },
        ok: false,
      });
    });
  });

  describe('login', () => {
    it('rejects an unknown email and still checks the password', async () => {
      expect.hasAssertions();

      const { auth, hasher, users } = createHarness();
      users.findByEmail.mockResolvedValue(null);
      hasher.verify.mockResolvedValue(false);

      const result = await auth.login({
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

      const { auth, hasher, refreshTokens, tokens, users } = createHarness();
      users.findByEmail.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(true);
      tokens.issueSession.mockReturnValue({
        refreshTokenId,
        session: authSession,
        sessionId,
      });
      refreshTokens.save.mockResolvedValue(undefined);

      const result = await auth.login({
        email: 'ALICE@example.com',
        password: 'correct horse battery staple',
      });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(users.findByEmail).toHaveBeenCalledWith('alice@example.com');
    });
  });

  describe('refresh', () => {
    const claims = {
      aud: 'social-network-api',
      exp: now + 604_800,
      iat: now,
      iss: 'social-network',
      jti: refreshTokenId,
      sid: sessionId,
      sub: userId,
      type: 'refresh' as const,
    };

    it('rotates a refresh token and preserves the session id', async () => {
      expect.hasAssertions();

      const { auth, refreshTokens, tokens, users } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({
        session: { expiresAt: Date.now() + 1_000_000, sessionId, userId },
        status: 'ok',
      });
      users.findById.mockResolvedValue(user);
      tokens.issueSession.mockReturnValue({
        refreshTokenId: 'new-refresh-token-id',
        session: authSession,
        sessionId,
      });
      refreshTokens.save.mockResolvedValue(undefined);

      const result = await auth.refresh({ refreshToken: 'refresh-token' });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(tokens.issueSession).toHaveBeenCalledWith(user, sessionId);
      expect(refreshTokens.save).toHaveBeenCalledWith({
        sessionId,
        tokenId: 'new-refresh-token-id',
        ttlSeconds: 604_800,
        userId,
      });
    });

    it('revokes every session when a refresh token is reused', async () => {
      expect.hasAssertions();

      const { auth, refreshTokens, tokens } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({ status: 'reused' });
      refreshTokens.revokeAllForUser.mockResolvedValue(1);

      const result = await auth.refresh({ refreshToken: 'refresh-token' });

      expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(userId);
      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.RefreshReused,
          message: 'Refresh token has already been used',
        },
        ok: false,
      });
    });

    it('rejects an unknown refresh token', async () => {
      expect.hasAssertions();

      const { auth, refreshTokens, tokens } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({ status: 'missing' });

      const result = await auth.refresh({ refreshToken: 'refresh-token' });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.InvalidToken,
          message: 'Refresh token is invalid',
        },
        ok: false,
      });
    });
  });

  describe('logout', () => {
    it('revokes the refresh session and denies the access token', async () => {
      expect.hasAssertions();

      const { auth, refreshTokens, tokens } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue({
        aud: 'social-network-api',
        exp: now + 900,
        iat: now,
        iss: 'social-network',
        jti: refreshTokenId,
        sid: sessionId,
        sub: userId,
        type: 'refresh',
      });
      refreshTokens.revoke.mockResolvedValue(undefined);
      refreshTokens.denyAccessToken.mockResolvedValue(undefined);

      const result = await auth.logout({
        auth: {
          principal: {
            permissions: [PERMISSIONS.ProfileRead],
            roles: [ROLE_CODES.User],
            sessionId,
            tokenId: 'access-token-id',
            userId,
          },
        },
        refreshToken: 'refresh-token',
      });

      expect(result).toStrictEqual({ data: { success: true }, ok: true });
      expect(refreshTokens.revoke).toHaveBeenCalledWith(userId, refreshTokenId);
      expect(refreshTokens.denyAccessToken).toHaveBeenCalledWith('access-token-id', 900);
    });
  });

  describe('changePassword', () => {
    it('updates the password and revokes every token of the user', async () => {
      expect.hasAssertions();

      const { auth, hasher, refreshTokens, users } = createHarness();
      users.findById.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(true);
      hasher.hash.mockResolvedValue('new-password-hash');
      users.updatePasswordHash.mockResolvedValue(undefined);
      refreshTokens.revokeAllForUser.mockResolvedValue(1);
      refreshTokens.revokeAccessTokensForUser.mockResolvedValue(undefined);
      refreshTokens.denyAccessToken.mockResolvedValue(undefined);

      const result = await auth.changePassword({
        auth: {
          principal: {
            permissions: [PERMISSIONS.ProfileRead],
            roles: [ROLE_CODES.User],
            sessionId,
            tokenId: 'access-token-id',
            userId,
          },
        },
        currentPassword: 'old-password',
        newPassword: 'new-password',
      });

      expect(result).toStrictEqual({ data: { success: true }, ok: true });
      expect(users.updatePasswordHash).toHaveBeenCalledWith(userId, 'new-password-hash');
      expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(userId);
      expect(refreshTokens.revokeAccessTokensForUser).toHaveBeenCalledWith(userId, 900);
      expect(refreshTokens.denyAccessToken).toHaveBeenCalledWith('access-token-id', 900);
    });

    it('rejects a wrong current password', async () => {
      expect.hasAssertions();

      const { auth, hasher, users } = createHarness();
      users.findById.mockResolvedValue(user);
      hasher.verify.mockResolvedValue(false);

      const result = await auth.changePassword({
        auth: {
          principal: {
            permissions: [PERMISSIONS.ProfileRead],
            roles: [ROLE_CODES.User],
            sessionId,
            tokenId: 'access-token-id',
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

  it('returns null for an invalid refresh token', () => {
    expect.hasAssertions();

    const { auth, tokens } = createHarness();
    tokens.verifyRefreshToken.mockImplementation(() => {
      throw new AuthTokenError('invalid_signature', 'invalid');
    });

    const verify = (
      auth as unknown as { verifyRefreshToken: (token: string) => unknown }
    ).verifyRefreshToken.bind(auth);

    expect(verify('broken')).toBeNull();
  });
});
