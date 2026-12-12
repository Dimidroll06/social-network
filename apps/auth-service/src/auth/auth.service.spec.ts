/* eslint-disable eslint/max-lines, eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null */
import {
  AUTH_ERROR_CODES,
  type AuthSession,
  PERMISSIONS,
  type PublicUser,
  ROLE_CODES,
} from '@social-network/contracts';
import type { UsersRpcClient } from '../users/users-rpc.client';
import { AuthService } from './auth.service';
import { type AuditEntry, RbacError, type RbacRepository, type RoleView } from './rbac.repository';
import type { RefreshTokenStore } from './refresh-token.store';
import type { TokenService } from './token.service';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const otherUserId = '019a8f5c-0000-7000-8000-000000000004';
const roleId = '019a8f5c-0000-7000-8000-000000000005';
const auditId = '019a8f5c-0000-7000-8000-000000000006';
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

const roleView: RoleView = {
  code: 'editor',
  createdAt: new Date('2026-12-12T10:00:00.000Z'),
  description: 'Content editor',
  id: roleId,
  isSystem: false,
  name: 'Editor',
  permissions: ['post:read', 'post:create'],
  updatedAt: new Date('2026-12-12T11:00:00.000Z'),
};

const auditEntry: AuditEntry = {
  action: 'role.create',
  actorId: userId,
  after: { code: 'editor' },
  before: null,
  createdAt: new Date('2026-12-12T12:00:00.000Z'),
  id: auditId,
  targetId: roleId,
  targetType: 'role',
};

const adminAuth = {
  principal: {
    permissions: [PERMISSIONS.AdminManage],
    roles: [ROLE_CODES.Admin],
    sessionId,
    tokenId: refreshTokenId,
    userId,
  },
};

const userAuth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId,
    tokenId: refreshTokenId,
    userId,
  },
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
    createRole: jest.fn(),
    deleteRole: jest.fn(),
    getAuthorization: jest.fn(),
    getUserRoleCodes: jest.fn(),
    listAudit: jest.fn(),
    listPermissions: jest.fn(),
    listRoles: jest.fn(),
    removeUser: jest.fn(),
    setUserRoles: jest.fn(),
    updateRole: jest.fn(),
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

  describe('admin RBAC', () => {
    it('rejects admin operations without the admin:manage permission', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();

      const result = await service.listRoles({ auth: userAuth });

      expect(result).toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.PermissionDenied,
          message: 'admin:manage permission is required',
        },
        ok: false,
      });
      expect(rbac.listRoles).not.toHaveBeenCalled();
    });

    it('lists roles with ISO timestamps and sorted permissions', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.listRoles.mockResolvedValue([roleView]);

      const result = await service.listRoles({ auth: adminAuth });

      expect(result).toStrictEqual({
        data: {
          items: [
            {
              code: 'editor',
              createdAt: '2026-12-12T10:00:00.000Z',
              description: 'Content editor',
              id: roleId,
              isSystem: false,
              name: 'Editor',
              permissions: ['post:create', 'post:read'],
              updatedAt: '2026-12-12T11:00:00.000Z',
            },
          ],
        },
        ok: true,
      });
    });

    it('lists permissions through the admin gate', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.listPermissions.mockResolvedValue([
        { code: 'admin:manage', description: 'Manage platform resources', id: roleId },
      ]);

      const result = await service.listPermissions({ auth: adminAuth });

      expect(result).toStrictEqual({
        data: {
          items: [
            {
              code: 'admin:manage',
              description: 'Manage platform resources',
              id: roleId,
            },
          ],
        },
        ok: true,
      });
    });

    it('creates roles with the principal user as the actor', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.createRole.mockResolvedValue(roleView);

      const result = await service.createRole({
        auth: adminAuth,
        code: 'editor',
        description: 'Content editor',
        name: 'Editor',
        permissions: ['post:read'],
      });

      expect(result).toStrictEqual({ data: { success: true }, ok: true });
      expect(rbac.createRole).toHaveBeenCalledWith({
        actorId: userId,
        code: 'editor',
        description: 'Content editor',
        name: 'Editor',
        permissions: ['post:read'],
      });
    });

    it('updates and deletes roles through the admin gate', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.updateRole.mockResolvedValue(roleView);
      rbac.deleteRole.mockResolvedValue();

      const updated = await service.updateRole({
        auth: adminAuth,
        name: 'Editor',
        permissions: ['post:read'],
        roleId,
      });
      const deleted = await service.deleteRole({ auth: adminAuth, roleId });

      expect(updated).toStrictEqual({ data: { success: true }, ok: true });
      expect(deleted).toStrictEqual({ data: { success: true }, ok: true });
      expect(rbac.updateRole).toHaveBeenCalledWith({
        actorId: userId,
        description: undefined,
        name: 'Editor',
        permissions: ['post:read'],
        roleId,
      });
      expect(rbac.deleteRole).toHaveBeenCalledWith(roleId, userId);
    });

    it('maps repository RBAC errors to contract failures', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.deleteRole.mockRejectedValue(
        new RbacError(AUTH_ERROR_CODES.SystemRole, 'System roles cannot be deleted'),
      );
      rbac.setUserRoles.mockRejectedValue(
        new RbacError(AUTH_ERROR_CODES.LastAdmin, 'Cannot remove the last admin'),
      );

      await expect(service.deleteRole({ auth: adminAuth, roleId })).resolves.toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.SystemRole,
          message: 'System roles cannot be deleted',
        },
        ok: false,
      });
      await expect(
        service.setUserRoles({ auth: adminAuth, roleCodes: [], userId: otherUserId }),
      ).resolves.toStrictEqual({
        error: {
          code: AUTH_ERROR_CODES.LastAdmin,
          message: 'Cannot remove the last admin',
        },
        ok: false,
      });
    });

    it('reads and replaces user roles through the admin gate', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.getUserRoleCodes.mockResolvedValue(['editor', 'user']);
      rbac.setUserRoles.mockResolvedValue(['user']);

      const current = await service.getUserRoles({ auth: adminAuth, userId: otherUserId });
      const replaced = await service.setUserRoles({
        auth: adminAuth,
        roleCodes: ['user'],
        userId: otherUserId,
      });

      expect(current).toStrictEqual({
        data: { roles: ['editor', 'user'] },
        ok: true,
      });
      expect(replaced).toStrictEqual({ data: { success: true }, ok: true });
      expect(rbac.setUserRoles).toHaveBeenCalledWith(otherUserId, ['user'], userId);
    });

    it('lists audit entries with ISO timestamps and cursor pagination', async () => {
      expect.hasAssertions();

      const { rbac, service } = createHarness();
      rbac.listAudit.mockResolvedValue({
        items: [auditEntry],
        nextCursor: '019a8f5c-0000-7000-8000-000000000007',
      });

      const result = await service.listAudit({
        auth: adminAuth,
        cursor: auditId,
        limit: 10,
        targetId: roleId,
        targetType: 'role',
      });

      expect(result).toStrictEqual({
        data: {
          items: [
            {
              action: 'role.create',
              actorId: userId,
              after: { code: 'editor' },
              before: null,
              createdAt: '2026-12-12T12:00:00.000Z',
              id: auditId,
              targetId: roleId,
              targetType: 'role',
            },
          ],
          nextCursor: '019a8f5c-0000-7000-8000-000000000007',
        },
        ok: true,
      });
      expect(rbac.listAudit).toHaveBeenCalledWith({
        cursor: auditId,
        limit: 10,
        targetId: roleId,
        targetType: 'role',
      });
    });
  });
});
