import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type CanViewContentResponse,
  type FeedSourcesResponse,
  QUEUES,
  type RpcResult,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';

const SERVICE_UNAVAILABLE_CODE = 'service_unavailable';

@Injectable()
export class UsersRpcClient {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(USERS_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, { serviceName: QUEUES.users });
  }

  async feedSources(viewerId: string): Promise<string[]> {
    const result = await this.call<FeedSourcesResponse>(UsersPatterns.FeedSources, { viewerId });

    return this.unwrap(result).userIds;
  }

  async canViewContent(viewerId: string, targetId: string): Promise<boolean> {
    const result = await this.call<CanViewContentResponse>(UsersPatterns.CanViewContent, {
      targetId,
      viewerId,
    });

    return this.unwrap(result).allowed;
  }

  private async call<TData>(pattern: string, input: unknown): Promise<RpcResult<TData>> {
    try {
      return await this.rpc.send<RpcResult<TData>>(pattern, input);
    } catch {
      throw new ServiceUnavailableException({
        code: SERVICE_UNAVAILABLE_CODE,
        message: `${QUEUES.users} is unavailable`,
      });
    }
  }

  private unwrap<TData>(result: RpcResult<TData>): TData {
    if (!result.ok) {
      throw new ServiceUnavailableException({
        code: SERVICE_UNAVAILABLE_CODE,
        message: `${QUEUES.users} is unavailable`,
      });
    }

    return result.data;
  }
}
