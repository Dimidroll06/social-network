import { Inject, Injectable } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_SERVICE,
  AuthPatterns,
  type AuthSession,
  type LogoutRequest,
  QUEUES,
  type RefreshRequest,
  type SuccessResponse,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';
import { callRpc } from '../common/rpc-call';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class AuthRpcService {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(AUTH_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, {
      serviceName: QUEUES.auth,
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  refresh(input: RefreshRequest): Promise<AuthSession> {
    return callRpc<AuthSession>(this.rpc, QUEUES.auth, AuthPatterns.Refresh, input);
  }

  logout(input: LogoutRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.rpc, QUEUES.auth, AuthPatterns.Logout, input);
  }
}
