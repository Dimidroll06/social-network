/* eslint-disable eslint/max-params, eslint/max-statements, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { AuthTokenError } from '@social-network/auth';
import {
  type ApiErrorCode,
  AUTH_ERROR_CODES,
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  type LogoutRequest,
  type RefreshRequest,
  type RefreshTokenClaims,
  type RegisterRequest,
  ROLE_CODES,
  type RpcFailure,
  type RpcResult,
  type SuccessResponse,
} from '@social-network/contracts';
import {
  isUniqueConstraintError,
  UsersRepository,
  type UserWithAuthorization,
} from '../users/users.repository';
import { PasswordHasher } from './password-hasher.service';
import { RefreshTokenStore } from './refresh-token.store';
import { TokenService } from './token.service';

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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly refreshTokens: RefreshTokenStore,
  ) {}

  async register(input: RegisterRequest): Promise<RpcResult<AuthSession>> {
    const email = normalizeEmail(input.email);

    if ((await this.users.findByEmail(email)) !== null) {
      return failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered');
    }

    if ((await this.users.findByUsername(input.username)) !== null) {
      return failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    try {
      const user = await this.users.create({
        email,
        passwordHash,
        roleCode: ROLE_CODES.User,
        username: input.username,
      });

      return await this.createSession(user);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const target = (error.meta?.target ?? []).join(',');

        return target.includes('username')
          ? failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken')
          : failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered');
      }

      throw error;
    }
  }

  async login(input: LoginRequest): Promise<RpcResult<AuthSession>> {
    const user = await this.users.findByEmail(normalizeEmail(input.email));
    const passwordMatches = await this.passwordHasher.verify(
      input.password,
      user?.passwordHash ?? null,
    );

    if (user === null || !passwordMatches) {
      return failure(AUTH_ERROR_CODES.InvalidCredentials, 'Invalid email or password');
    }

    return this.createSession(user);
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

    return this.createSession(user, claims.sid);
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

  async changePassword(input: ChangePasswordRequest): Promise<RpcResult<SuccessResponse>> {
    const user = await this.users.findById(input.auth.principal.userId);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'User is not available');
    }

    if (!(await this.passwordHasher.verify(input.currentPassword, user.passwordHash))) {
      return failure(AUTH_ERROR_CODES.CurrentPasswordInvalid, 'Current password is invalid');
    }

    const passwordHash = await this.passwordHasher.hash(input.newPassword);
    await this.users.updatePasswordHash(user.id, passwordHash);
    await this.refreshTokens.revokeAllForUser(user.id);
    await this.refreshTokens.revokeAccessTokensForUser(user.id, this.tokens.accessTtlSeconds);
    await this.refreshTokens.denyAccessToken(
      input.auth.principal.tokenId,
      this.tokens.accessTtlSeconds,
    );

    return success();
  }

  private async createSession(
    user: UserWithAuthorization,
    sessionId?: string,
  ): Promise<RpcResult<AuthSession>> {
    const issued = this.tokens.issueSession(user, sessionId);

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
