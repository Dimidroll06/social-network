/* eslint-disable eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null */
import {
  AUTH_ERROR_CODES,
  type AuthSession,
  PERMISSIONS,
  type PublicUser,
  ROLE_CODES,
} from '@social-network/contracts';
import type { UsersRpcClient } from '../users/users-rpc.client';
import { AuthService } from './auth.service';
import type { RbacRepository } from './rbac.repository';
import type { RefreshTokenStore } from './refresh-token.store';
import type { TokenService } from './token.service';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const sessionId = '019a8f5c-0000-7000-8000-000000000002';
const refreshTokenId = '019a8f5c-0000-7000-8000-000000000003';
const now = Math.floor(Date.now() / 1000);

const publicUser: PublicUser = {
  createdAt: '2026-12-07T00:00:00.000Z',
  email: 'alice@example.com',
  id: userId,
  username: 'alice',
};

const authorization = {
  permissions: [PERMISSIONS.ProfileRead],
  roles: [ROLE_CODES.User],
};

const authSession: AuthSession = {
  permissions: authorization.permissions,
  roles: authorization.roles,
  tokens: {
    accessToken: 'access-token',
    expiresIn: 900,
    refreshToken: 'refresh-token',
    tokenType: 'Bearer',
  },
  user: publicUser,
};

interface Harness {
  rbac: jest.Mocked<RbacRepository>;
  refreshTokens: jest.Mocked<RefreshTokenStore>;
  service: AuthService;
  tokens: jest.Mocked<TokenService>;
  users: jest.Mocked<UsersRpcClient>;
}

function createHarness(): Harness {
  const rbac = {
    assignRole: jest.fn(),
    getAuthorization: jest.fn(),
    removeUser: jest.fn(),
  } as unknown as jest.Mocked<RbacRepository>;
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
  const users = {
    findById: jest.fn(),
  } as unknown as jest.Mocked<UsersRpcClient>;

  return {
    rbac,
    refreshTokens,
    service: new AuthService(rbac, tokens, refreshTokens, users),
    tokens,
    users,
  };
}

describe('AuthService', () => {
  describe('issueSession', () => {
    it('assigns the default role, builds claims, and stores the refresh session', async () => {
      expect.hasAssertions();

      const { rbac, refreshTokens, service, tokens } = createHarness();
      rbac.getAuthorization.mockResolvedValue(authorization);
      tokens.issueSession.mockReturnValue({ refreshTokenId, session: authSession, sessionId });

      const result = await service.issueSession({
        assignDefaultRole: true,
        user: publicUser,
      });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(rbac.assignRole).toHaveBeenCalledWith(userId, ROLE_CODES.User);
      expect(tokens.issueSession).toHaveBeenCalledWith(publicUser, authorization, undefined);
      expect(refreshTokens.save).toHaveBeenCalledWith({
        sessionId,
        tokenId: refreshTokenId,
        ttlSeconds: 604_800,
        userId,
      });
    });

    it('rejects a user without roles', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.getAuthorization.mockResolvedValue({ permissions: [], roles: [] });

      const result = await service.issueSession({ user: publicUser });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.Unauthorized,
          message: 'User has no assigned role',
        },
        ok: false,
      });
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

    it('loads identity and permissions, then rotates the token', async () => {
      expect.hasAssertions();

      const { rbac, refreshTokens, service, tokens, users } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({
        session: { expiresAt: Date.now() + 1_000_000, sessionId, userId },
        status: 'ok',
      });
      users.findById.mockResolvedValue(publicUser);
      rbac.getAuthorization.mockResolvedValue(authorization);
      tokens.issueSession.mockReturnValue({
        refreshTokenId: 'new-refresh-token-id',
        session: authSession,
        sessionId,
      });

      const result = await service.refresh({ refreshToken: 'refresh-token' });

      expect(result).toStrictEqual({ data: authSession, ok: true });
      expect(users.findById).toHaveBeenCalledWith(userId);
      expect(tokens.issueSession).toHaveBeenCalledWith(publicUser, authorization, sessionId);
    });

    it('revokes every session when a refresh token is reused', async () => {
      expect.hasAssertions();

      const { refreshTokens, service, tokens } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({ status: 'reused' });
      refreshTokens.revokeAllForUser.mockResolvedValue(1);

      const result = await service.refresh({ refreshToken: 'refresh-token' });

      expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(userId);
      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.RefreshReused,
          message: 'Refresh token has already been used',
        },
        ok: false,
      });
    });

    it('rejects a refresh token for a missing user', async () => {
      expect.hasAssertions();

      const { refreshTokens, service, tokens, users } = createHarness();
      tokens.verifyRefreshToken.mockReturnValue(claims);
      refreshTokens.consume.mockResolvedValue({
        session: { expiresAt: Date.now() + 1_000_000, sessionId, userId },
        status: 'ok',
      });
      users.findById.mockResolvedValue(null);

      const result = await service.refresh({ refreshToken: 'refresh-token' });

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

      const { refreshTokens, service, tokens } = createHarness();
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

      const result = await service.logout({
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

  describe('revokeUserSessions', () => {
    it('removes refresh sessions and expires access tokens for the user', async () => {
      expect.hasAssertions();

      const { refreshTokens, service } = createHarness();

      const result = await service.revokeUserSessions({ userId });

      expect(result).toStrictEqual({ data: { success: true }, ok: true });
      expect(refreshTokens.revokeAllForUser).toHaveBeenCalledWith(userId);
      expect(refreshTokens.revokeAccessTokensForUser).toHaveBeenCalledWith(userId, 900);
    });
  });

  describe('checkPermission', () => {
    it('reports whether the user has the permission', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.getAuthorization.mockResolvedValue(authorization);

      const result = await service.checkPermission({
        permission: PERMISSIONS.ProfileRead,
        userId,
      });

      expect(result).toStrictEqual({
        data: {
          allowed: true,
          permissions: authorization.permissions,
          roles: authorization.roles,
        },
        ok: true,
      });
    });
  });
});
