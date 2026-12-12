import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type ReconcileCountersRequest,
  type ReconcileCountersResponse,
  type RpcResult,
  UsersPatterns,
} from '@social-network/contracts';
import { MaintenanceService } from './maintenance.service';

@Controller()
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @MessagePattern(UsersPatterns.MaintenanceReconcileCounters)
  reconcileCounters(
    input: ReconcileCountersRequest,
  ): Promise<RpcResult<ReconcileCountersResponse>> {
    return this.maintenance.reconcileCounters(input);
  }
}
