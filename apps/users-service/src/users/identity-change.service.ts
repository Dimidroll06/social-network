/* eslint-disable eslint/init-declarations, eslint/max-statements, eslint/no-ternary, eslint/prefer-destructuring, unicorn/no-lonely-if */
import { Injectable } from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  type AuthSession,
  type ChangeIdentityRequest,
  type RpcFailure,
  type RpcResult,
} from '@social-network/contracts';
import { AuthRpcClient } from './auth-rpc.client';
import { PasswordHasher } from './password-hasher.service';
import { isUniqueConstraintError, UsersRepository } from './users.repository';
import { toPublicUser } from './users.mapper';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class IdentityChangeService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly auth: AuthRpcClient,
  ) {}

  async changeIdentity(input: ChangeIdentityRequest): Promise<RpcResult<AuthSession>> {
    const userId = input.auth.principal.userId;
    const user = await this.users.findById(userId);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'User is not available');
    }

    if (!(await this.passwordHasher.verify(input.currentPassword, user.passwordHash))) {
      return failure(AUTH_ERROR_CODES.CurrentPasswordInvalid, 'Current password is invalid');
    }

    const email = input.email === undefined ? undefined : normalizeEmail(input.email);
    const username = input.username?.trim();

    if (email !== undefined && email !== user.email) {
      if ((await this.users.findByEmail(email)) !== null) {
        return failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered');
      }
    }

    if (username !== undefined && username.toLowerCase() !== user.usernameLower) {
      if ((await this.users.findByUsernameLower(username.toLowerCase())) !== null) {
        return failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken');
      }
    }

    let updated;

    try {
      updated = await this.users.updateIdentity(userId, {
        ...(email === undefined ? {} : { email }),
        ...(username === undefined ? {} : { username, usernameLower: username.toLowerCase() }),
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const target = (error.meta?.target ?? []).join(',');

        return target.includes('email')
          ? failure(AUTH_ERROR_CODES.EmailTaken, 'Email is already registered')
          : failure(AUTH_ERROR_CODES.UsernameTaken, 'Username is already taken');
      }

      throw error;
    }

    await this.auth.revokeUserSessions(userId);

    return this.auth.issueSession({ user: toPublicUser(updated) });
  }
}
