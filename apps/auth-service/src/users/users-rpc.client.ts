/* eslint-disable unicorn/no-null */
/* eslint-disable eslint/init-declarations */
import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type PublicUser,
  type RpcResult,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';

const RPC_TIMEOUT_MS = 5000;
const NOT_FOUND_CODE = 'not_found';

@Injectable()
export class UsersRpcClient {
  constructor(@Inject(USERS_SERVICE) private readonly users: ClientProxy) {}

  async findById(id: string): Promise<PublicUser | null> {
    let result: RpcResult<PublicUser>;

    try {
      result = await firstValueFrom(
        this.users
          .send<RpcResult<PublicUser>>(UsersPatterns.IdentityFindById, { id })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
    } catch {
      throw new ServiceUnavailableException({
        code: 'service_unavailable',
        message: 'users-service is unavailable',
      });
    }

    if (!result.ok) {
      if (result.error.code === NOT_FOUND_CODE) {
        return null;
      }

      throw new ServiceUnavailableException(result.error);
    }

    return result.data;
  }
}
