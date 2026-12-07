import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  AuthPatterns,
  QUEUES,
  type ServicePingResponse,
  type ServiceReadinessResponse,
} from '@social-network/contracts';
import { PrismaService } from './prisma/prisma.service';

@Controller()
export class ServiceController {
  constructor(private readonly prisma: PrismaService) {}

  @MessagePattern(AuthPatterns.Ping)
  ping(): ServicePingResponse {
    return {
      service: QUEUES.auth,
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  @MessagePattern(AuthPatterns.Readiness)
  async readiness(): Promise<ServiceReadinessResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        database: 'ok',
        service: QUEUES.auth,
        status: 'ok',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        database: 'error',
        service: QUEUES.auth,
        status: 'error',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
