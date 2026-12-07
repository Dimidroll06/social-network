/* eslint-disable eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { AuthTokenError } from '@social-network/auth';
import {
  type ApiErrorCode,
  type AssignRoleRequest,
  AUTH_ERROR_CODES,
  type AuthSession,
  type CheckPermissionRequest,
  type IssueSessionRequest,
  type LogoutRequest,
  type PermissionCheck,
  type PublicUser,
  type RefreshRequest,
  type RefreshTokenClaims,
  type RemoveUserRequest,
  type RevokeUserSessionsRequest,
  type RpcFailure,
  type RpcResult,
  type SuccessResponse,
} from '@social-network/contracts';
import { type Authorization, RbacRepository } from './rbac.repository';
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
