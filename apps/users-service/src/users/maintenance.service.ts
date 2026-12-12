import { Injectable } from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  PERMISSIONS,
  type ReconcileCountersRequest,
  type ReconcileCountersResponse,
  type RpcFailure,
  type RpcResult,
} from '@social-network/contracts';
import { UsersRepository } from './users.repository';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

@Injectable()
export class MaintenanceService {
  constructor(private readonly users: UsersRepository) {}

  async reconcileCounters(
    input: ReconcileCountersRequest,
  ): Promise<RpcResult<ReconcileCountersResponse>> {
    if (!input.auth.principal.permissions.includes(PERMISSIONS.AdminManage)) {
      return failure(AUTH_ERROR_CODES.PermissionDenied, 'Permission denied');
    }

    const usersUpdated = await this.users.reconcileCounters();

    return { data: { usersUpdated }, ok: true };
  }
}
