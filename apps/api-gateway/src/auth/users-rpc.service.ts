/* eslint-disable eslint/init-declarations */
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type RpcResult,
  type SuccessResponse,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';
import { toHttpException } from '../common/rpc-error.mapper';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class UsersRpcService {
  constructor(@Inject(USERS_SERVICE) private readonly users: ClientProxy) {}

  register(input: RegisterRequest): Promise<AuthSession> {
    return this.call<AuthSession>(UsersPatterns.Register, input);
  }

  login(input: LoginRequest): Promise<AuthSession> {
    return this.call<AuthSession>(UsersPatterns.Login, input);
  }

  changePassword(input: ChangePasswordRequest): Promise<SuccessResponse> {
    return this.call<SuccessResponse>(UsersPatterns.ChangePassword, input);
  }

  private async call<TResult>(pattern: string, input: unknown): Promise<TResult> {
    let result: RpcResult<TResult>;

    try {
      result = await firstValueFrom(
        this.users.send<RpcResult<TResult>>(pattern, input).pipe(timeout(RPC_TIMEOUT_MS)),
      );
    } catch {
      throw new ServiceUnavailableException({
        code: 'service_unavailable',
        message: 'users-service is unavailable',
      });
    }

    if (!result.ok) {
      throw toHttpException(result.error);
    }

    return result.data;
  }
}
