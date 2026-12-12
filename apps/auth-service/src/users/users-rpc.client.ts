/* eslint-disable eslint/init-declarations, unicorn/no-null */
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type PublicUser,
  type RpcResult,
  USER_ERROR_CODES,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class UsersRpcClient {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(USERS_SERVICE) users: ClientProxy) {
    this.rpc = new ResilientRpcClient(users, {
      retryAttempts: 0,
      serviceName: 'users-service',
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  async findById(id: string): Promise<PublicUser | null> {
    let result: RpcResult<PublicUser>;

    try {
      result = await this.rpc.send<RpcResult<PublicUser>>(UsersPatterns.IdentityFindById, { id });
    } catch {
      throw new ServiceUnavailableException({
        code: 'service_unavailable',
        message: 'users-service is unavailable',
      });
    }

    if (!result.ok) {
      if (result.error.code === USER_ERROR_CODES.NotFound) {
        return null;
      }

      throw new ServiceUnavailableException(result.error);
    }

    return result.data;
  }
}
