import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_SERVICE,
  AuthPatterns,
  type AuthSession,
  type IssueSessionRequest,
  type RpcResult,
} from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';

const RPC_TIMEOUT_MS = 5000;
const SERVICE_UNAVAILABLE_CODE = 'service_unavailable';

@Injectable()
export class AuthRpcClient {
  constructor(@Inject(AUTH_SERVICE) private readonly auth: ClientProxy) {}

  issueSession(input: IssueSessionRequest): Promise<RpcResult<AuthSession>> {
    return this.call<AuthSession>(AuthPatterns.IssueSession, input);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    const result = await this.call<{ success: true }>(AuthPatterns.RevokeUserSessions, { userId });

    if (!result.ok) {
      throw new ServiceUnavailableException(result.error);
    }
  }

  async removeUser(userId: string): Promise<void> {
    const result = await this.call<{ success: true }>(AuthPatterns.RemoveUser, { userId });

    if (!result.ok) {
      throw new ServiceUnavailableException(result.error);
    }
  }

  private async call<TData>(pattern: string, input: unknown): Promise<RpcResult<TData>> {
    try {
      return await firstValueFrom(
        this.auth.send<RpcResult<TData>>(pattern, input).pipe(timeout(RPC_TIMEOUT_MS)),
      );
    } catch {
      throw new ServiceUnavailableException({
        code: SERVICE_UNAVAILABLE_CODE,
        message: 'auth-service is unavailable',
      });
    }
  }
}
