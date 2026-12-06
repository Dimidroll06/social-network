import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  POSTS_SERVICE,
  PostsPatterns,
  type ServiceName,
  type ServicePingResponse,
  type ServiceReadinessResponse,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { catchError, firstValueFrom, of, timeout } from 'rxjs';
import { Public } from './auth/public.decorator';

const READINESS_TIMEOUT_MS = 3000;

interface HealthServicesResponse {
  posts: ServicePingResponse;
  users: ServicePingResponse;
}

interface HealthReadyResponse {
  checks: ServiceReadinessResponse[];
  status: 'ok';
}

@Controller('health')
export class HealthController {
  constructor(
    @Inject(USERS_SERVICE) private readonly users: ClientProxy,
    @Inject(POSTS_SERVICE) private readonly posts: ClientProxy,
  ) {}

  @Public()
  @Get('services')
  async services(): Promise<HealthServicesResponse> {
    const [users, posts] = await Promise.all([
      firstValueFrom(this.users.send<ServicePingResponse>(UsersPatterns.Ping, {})),
      firstValueFrom(this.posts.send<ServicePingResponse>(PostsPatterns.Ping, {})),
    ]);

    return { posts, users };
  }

  @Public()
  @Get('ready')
  async ready(): Promise<HealthReadyResponse> {
    const checks = await Promise.all([
      this.check('users-service', this.users, UsersPatterns.Readiness),
      this.check('posts-service', this.posts, PostsPatterns.Readiness),
    ]);

    if (checks.some((check) => check.status !== 'ok')) {
      throw new ServiceUnavailableException({ checks, status: 'error' });
    }

    return { checks, status: 'ok' };
  }

  private check(
    service: ServiceName,
    client: ClientProxy,
    pattern: string,
  ): Promise<ServiceReadinessResponse> {
    return firstValueFrom(
      client.send<ServiceReadinessResponse>(pattern, {}).pipe(
        timeout(READINESS_TIMEOUT_MS),
        catchError(() =>
          of({
            database: 'error' as const,
            service,
            status: 'error' as const,
            timestamp: new Date().toISOString(),
          }),
        ),
      ),
    );
  }
}
