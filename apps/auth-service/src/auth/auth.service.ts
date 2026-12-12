/* eslint-disable eslint/max-lines, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { AuthTokenError } from '@social-network/auth';
import {
  type ApiErrorCode,
  type AssignRoleRequest,
  type AuditListRequest,
  type AuditPage,
  AUTH_ERROR_CODES,
  type AuthContext,
  type AuthSession,
  type CheckPermissionRequest,
  type CreateRoleRequest,
  type IssueSessionRequest,
  type LogoutRequest,
  type PermissionCheck,
  type PermissionRecord,
  PERMISSIONS,
  type PermissionsListRequest,
  type PermissionsListResponse,
  type PublicUser,
  type RefreshRequest,
  type RefreshTokenClaims,
  type RemoveUserRequest,
  type RevokeUserSessionsRequest,
  type RoleAuditEntry,
  type RoleRecord,
  type RolesListRequest,
  type RolesListResponse,
  type RoleTargetRequest,
  type RpcFailure,
  type RpcResult,
  type SuccessResponse,
  type UpdateRoleRequest,
  type UserRolesGetRequest,
  type UserRolesGetResponse,
  type UserRolesSetRequest,
} from '@social-network/contracts';
import {
  type AuditEntry,
  type Authorization,
  type PermissionView,
  RbacError,
  RbacRepository,
  type RoleView,
} from './rbac.repository';
import { RefreshTokenStore } from './refresh-token.store';
import { TokenService } from './token.service';
import { UsersRpcClient } from '../users/users-rpc.client';

function failure(code: ApiErrorCode, message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

function success(): RpcResult<SuccessResponse> {
  return {
    data: { success: true },
    ok: true,
  };
}

function toRoleRecord(role: RoleView): RoleRecord {
  return {
    code: role.code,
    createdAt: role.createdAt.toISOString(),
    description: role.description,
    id: role.id,
    isSystem: role.isSystem,
    name: role.name,
    permissions: role.permissions.toSorted(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

function toPermissionRecord(permission: PermissionView): PermissionRecord {
  return {
    code: permission.code,
    description: permission.description,
    id: permission.id,
  };
}

function toRoleAuditEntry(entry: AuditEntry): RoleAuditEntry {
  return {
    action: entry.action,
    actorId: entry.actorId,
    after: entry.after,
    before: entry.before,
    createdAt: entry.createdAt.toISOString(),
    id: entry.id,
    targetId: entry.targetId,
    targetType: entry.targetType,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly rbac: RbacRepository,
    private readonly tokens: TokenService,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly users: UsersRpcClient,
  ) {}

  async issueSession(input: IssueSessionRequest): Promise<RpcResult<AuthSession>> {
    if (input.assignDefaultRole === true) {
      await this.rbac.assignRole(input.user.id, 'user');
    }

    const authorization = await this.rbac.getAuthorization(input.user.id);

    if (authorization.roles.length === 0) {
      return failure(AUTH_ERROR_CODES.Unauthorized, 'User has no assigned role');
    }

    return this.createSession(input.user, authorization, input.sessionId);
  }

  async refresh(input: RefreshRequest): Promise<RpcResult<AuthSession>> {
    const claims = this.verifyRefreshToken(input.refreshToken);

    if (claims === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'Refresh token is invalid');
    }

    const consumed = await this.refreshTokens.consume(claims.jti);

    if (consumed.status === 'reused') {
      await this.refreshTokens.revokeAllForUser(claims.sub);
      return failure(AUTH_ERROR_CODES.RefreshReused, 'Refresh token has already been used');
    }

    if (consumed.status === 'missing') {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'Refresh token is invalid');
    }

    if (consumed.session.userId !== claims.sub || consumed.session.sessionId !== claims.sid) {
      await this.refreshTokens.revokeAllForUser(claims.sub);
      return failure(AUTH_ERROR_CODES.InvalidToken, 'Refresh token is invalid');
    }

    const user = await this.users.findById(claims.sub);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'Refresh token is invalid');
    }

    const authorization = await this.rbac.getAuthorization(user.id);

    if (authorization.roles.length === 0) {
      return failure(AUTH_ERROR_CODES.Unauthorized, 'User has no assigned role');
    }

    return this.createSession(user, authorization, claims.sid);
  }

  async logout(input: LogoutRequest): Promise<RpcResult<SuccessResponse>> {
    const claims = this.verifyRefreshToken(input.refreshToken);

    if (claims === null || claims.sub !== input.auth.principal.userId) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'Refresh token is invalid');
    }

    await this.refreshTokens.revoke(claims.sub, claims.jti);

    await this.refreshTokens.denyAccessToken(
      input.auth.principal.tokenId,
      this.tokens.accessTtlSeconds,
    );

    return success();
  }

  async revokeUserSessions(input: RevokeUserSessionsRequest): Promise<RpcResult<SuccessResponse>> {
    await this.refreshTokens.revokeAllForUser(input.userId);
    await this.refreshTokens.revokeAccessTokensForUser(input.userId, this.tokens.accessTtlSeconds);

    return success();
  }

  async assignRole(input: AssignRoleRequest): Promise<RpcResult<SuccessResponse>> {
    await this.rbac.assignRole(input.userId, input.roleCode);

    return success();
  }

  async removeUser(input: RemoveUserRequest): Promise<RpcResult<SuccessResponse>> {
    await this.rbac.removeUser(input.userId);

    return success();
  }

  async checkPermission(input: CheckPermissionRequest): Promise<RpcResult<PermissionCheck>> {
    const authorization = await this.rbac.getAuthorization(input.userId);

    return {
      data: {
        allowed: authorization.permissions.includes(input.permission),
        permissions: authorization.permissions,
        roles: authorization.roles,
      },
      ok: true,
    };
  }

  async listRoles(input: RolesListRequest): Promise<RpcResult<RolesListResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    const roles = await this.rbac.listRoles();

    return {
      data: { items: roles.map((role) => toRoleRecord(role)) },
      ok: true,
    };
  }

  async createRole(input: CreateRoleRequest): Promise<RpcResult<SuccessResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    try {
      await this.rbac.createRole({
        actorId: input.auth.principal.userId,
        code: input.code,
        description: input.description,
        name: input.name,
        permissions: input.permissions,
      });
    } catch (error) {
      return this.rbacFailure(error);
    }

    return success();
  }

  async updateRole(input: UpdateRoleRequest): Promise<RpcResult<SuccessResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    try {
      await this.rbac.updateRole({
        actorId: input.auth.principal.userId,
        description: input.description,
        name: input.name,
        permissions: input.permissions,
        roleId: input.roleId,
      });
    } catch (error) {
      return this.rbacFailure(error);
    }

    return success();
  }

  async deleteRole(input: RoleTargetRequest): Promise<RpcResult<SuccessResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    try {
      await this.rbac.deleteRole(input.roleId, input.auth.principal.userId);
    } catch (error) {
      return this.rbacFailure(error);
    }

    return success();
  }

  async listPermissions(
    input: PermissionsListRequest,
  ): Promise<RpcResult<PermissionsListResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    const permissions = await this.rbac.listPermissions();

    return {
      data: { items: permissions.map((permission) => toPermissionRecord(permission)) },
      ok: true,
    };
  }

  async getUserRoles(input: UserRolesGetRequest): Promise<RpcResult<UserRolesGetResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    const roles = await this.rbac.getUserRoleCodes(input.userId);

    return {
      data: { roles },
      ok: true,
    };
  }

  async setUserRoles(input: UserRolesSetRequest): Promise<RpcResult<SuccessResponse>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    try {
      await this.rbac.setUserRoles(input.userId, input.roleCodes, input.auth.principal.userId);
    } catch (error) {
      return this.rbacFailure(error);
    }

    return success();
  }

  async listAudit(input: AuditListRequest): Promise<RpcResult<AuditPage>> {
    const denied = this.requireAdmin(input.auth);

    if (denied !== null) {
      return denied;
    }

    const page = await this.rbac.listAudit({
      cursor: input.cursor,
      limit: input.limit,
      targetId: input.targetId,
      targetType: input.targetType,
    });

    return {
      data: {
        items: page.items.map((entry) => toRoleAuditEntry(entry)),
        nextCursor: page.nextCursor,
      },
      ok: true,
    };
  }

  private requireAdmin(auth: AuthContext): RpcFailure | null {
    if (auth.principal.permissions.includes(PERMISSIONS.AdminManage)) {
      return null;
    }

    return failure(AUTH_ERROR_CODES.PermissionDenied, 'admin:manage permission is required');
  }

  private rbacFailure(error: unknown): RpcFailure {
    if (error instanceof RbacError) {
      return failure(error.code, error.message);
    }

    throw error;
  }

  private async createSession(
    user: PublicUser,
    authorization: Authorization,
    sessionId?: string,
  ): Promise<RpcResult<AuthSession>> {
    const issued = this.tokens.issueSession(user, authorization, sessionId);

    await this.refreshTokens.save({
      sessionId: issued.sessionId,
      tokenId: issued.refreshTokenId,
      ttlSeconds: this.tokens.refreshTtlSeconds,
      userId: user.id,
    });

    return {
      data: issued.session,
      ok: true,
    };
  }

  private verifyRefreshToken(token: string): RefreshTokenClaims | null {
    try {
      return this.tokens.verifyRefreshToken(token);
    } catch (error) {
      if (error instanceof AuthTokenError) {
        return null;
      }

      throw error;
    }
  }
}
