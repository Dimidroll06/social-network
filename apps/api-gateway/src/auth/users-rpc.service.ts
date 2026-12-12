import { Inject, Injectable } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
  QUEUES,
  type RegisterRequest,
  type SuccessResponse,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';
import { callRpc } from '../common/rpc-call';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class UsersRpcService {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(USERS_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, {
      serviceName: QUEUES.users,
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  register(input: RegisterRequest): Promise<AuthSession> {
    return callRpc<AuthSession>(this.rpc, QUEUES.users, UsersPatterns.Register, input);
  }

  login(input: LoginRequest): Promise<AuthSession> {
    return callRpc<AuthSession>(this.rpc, QUEUES.users, UsersPatterns.Login, input);
  }

  changePassword(input: ChangePasswordRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.rpc, QUEUES.users, UsersPatterns.ChangePassword, input);
  }
}
