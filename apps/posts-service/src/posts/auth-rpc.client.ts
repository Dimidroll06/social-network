import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_SERVICE,
  AuthPatterns,
  type PermissionCheck,
  QUEUES,
  type RpcResult,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';

const SERVICE_UNAVAILABLE_CODE = 'service_unavailable';

@Injectable()
export class AuthRpcClient {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(AUTH_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, { serviceName: QUEUES.auth });
  }

  async checkPermission(userId: string, permission: string): Promise<boolean> {
    const result = await this.call<PermissionCheck>(AuthPatterns.CheckPermission, {
      permission,
      userId,
    });

    return result.ok && result.data.allowed;
  }

  private async call<TData>(pattern: string, input: unknown): Promise<RpcResult<TData>> {
    try {
      return await this.rpc.send<RpcResult<TData>>(pattern, input);
    } catch {
      throw new ServiceUnavailableException({
        code: SERVICE_UNAVAILABLE_CODE,
        message: `${QUEUES.auth} is unavailable`,
      });
    }
  }
}
