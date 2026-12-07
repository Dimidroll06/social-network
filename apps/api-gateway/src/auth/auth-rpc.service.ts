/* eslint-disable eslint/init-declarations */
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_SERVICE,
  AuthPatterns,
  type AuthSession,
  type LogoutRequest,
  type RefreshRequest,
  type RpcResult,
  type SuccessResponse,
} from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';
import { toHttpException } from '../common/rpc-error.mapper';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class AuthRpcService {
  constructor(@Inject(AUTH_SERVICE) private readonly auth: ClientProxy) {}

  refresh(input: RefreshRequest): Promise<AuthSession> {
    return this.call<AuthSession>(AuthPatterns.Refresh, input);
  }

  logout(input: LogoutRequest): Promise<SuccessResponse> {
    return this.call<SuccessResponse>(AuthPatterns.Logout, input);
  }

  private async call<TResult>(pattern: string, input: unknown): Promise<TResult> {
    let result: RpcResult<TResult>;

    try {
      result = await firstValueFrom(
        this.auth.send<RpcResult<TResult>>(pattern, input).pipe(timeout(RPC_TIMEOUT_MS)),
      );
    } catch {
      throw new ServiceUnavailableException({
        code: 'service_unavailable',
        message: 'auth-service is unavailable',
      });
    }

    if (!result.ok) {
      throw toHttpException(result.error);
    }

    return result.data;
  }
}
