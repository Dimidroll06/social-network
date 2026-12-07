/* eslint-disable eslint/init-declarations, eslint/max-statements, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import {
  type ApiErrorCode,
  AUTH_ERROR_CODES,
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type RpcFailure,
  type RpcResult,
  type SuccessResponse,
} from '@social-network/contracts';
import { AuthRpcClient } from './auth-rpc.client';
import { PasswordHasher } from './password-hasher.service';
import { toPublicUser } from './users.mapper';
import { isUniqueConstraintError, UsersRepository } from './users.repository';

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
export class UsersAuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly auth: AuthRpcClient,
  ) {}

  async register(input: RegisterRequest): Promise<RpcResult<AuthSession>> {
    const email = normalizeEmail(input.email);

    if ((await this.users.findByEmail(email)) !== null) {
      return failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered');
    }

    if ((await this.users.findByUsernameLower(input.username.toLowerCase())) !== null) {
      return failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    let user;

    try {
      user = await this.users.create({
        email,
        passwordHash,
        username: input.username,
        usernameLower: input.username.toLowerCase(),
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const target = (error.meta?.target ?? []).join(',');

        return target.includes('username')
          ? failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken')
          : failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered');
      }

      throw error;
    }

    try {
      const result = await this.auth.issueSession({
        assignDefaultRole: true,
        user: toPublicUser(user),
      });

      if (!result.ok) {
        await this.compensate(user.id);
      }

      return result;
    } catch (error) {
      await this.compensate(user.id);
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

    return this.auth.issueSession({ user: toPublicUser(user) });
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
    await this.auth.revokeUserSessions(user.id);

    return success();
  }

  private async compensate(userId: string): Promise<void> {
    try {
      await this.auth.removeUser(userId);
    } catch {
      // Best effort: the user row still has to be removed even if RBAC cleanup fails.
    }

    await this.users.deleteById(userId);
  }
}
