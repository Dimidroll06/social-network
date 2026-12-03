import { ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  POSTS_SERVICE,
  PostsPatterns,
  QUEUES,
  type ServicePingResponse,
  servicePingResponseSchema,
  type ServiceReadinessResponse,
  serviceReadinessResponseSchema,
  USERS_SERVICE,
  UsersPatterns,
} from '@social-network/contracts';
import { Observable, of, throwError } from 'rxjs';
import { HealthController } from './health.controller';

const HTTP_STATUS_SERVICE_UNAVAILABLE = 503;

const timestamp = new Date().toISOString();

const usersPing: ServicePingResponse = {
  service: QUEUES.users,
  status: 'ok',
  timestamp,
};

const postsPing: ServicePingResponse = {
  service: QUEUES.posts,
  status: 'ok',
  timestamp,
};

const usersReadiness: ServiceReadinessResponse = {
  database: 'ok',
  service: QUEUES.users,
  status: 'ok',
  timestamp,
};

const postsReadiness: ServiceReadinessResponse = {
  database: 'ok',
  service: QUEUES.posts,
  status: 'ok',
  timestamp,
};

function createClient(responses: Record<string, unknown>): ClientProxy {
  return {
    send: jest.fn((pattern: string): Observable<unknown> => of(responses[pattern])),
  } as unknown as ClientProxy;
}

function createFailingClient(message: string): ClientProxy {
  return {
    send: jest.fn((): Observable<never> => throwError(() => new Error(message))),
  } as unknown as ClientProxy;
}

function createModule(users: ClientProxy, posts: ClientProxy): Promise<TestingModule> {
  return Test.createTestingModule({
    controllers: [HealthController],
    providers: [
      { provide: USERS_SERVICE, useValue: users },
      { provide: POSTS_SERVICE, useValue: posts },
    ],
  }).compile();
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error;
  }
}

function assertServiceUnavailable(error: unknown): asserts error is ServiceUnavailableException {
  if (!(error instanceof ServiceUnavailableException)) {
    throw new TypeError('expected ServiceUnavailableException');
  }
}

describe('HealthController', () => {
  let controller: HealthController;
  let users: ClientProxy;
  let posts: ClientProxy;

  beforeEach(async () => {
    users = createClient({
      [UsersPatterns.Ping]: usersPing,
      [UsersPatterns.Readiness]: usersReadiness,
    });
    posts = createClient({
      [PostsPatterns.Ping]: postsPing,
      [PostsPatterns.Readiness]: postsReadiness,
    });

    const module = await createModule(users, posts);
    controller = module.get(HealthController);
  });

  describe('services', () => {
    it('returns both services', async () => {
      expect.hasAssertions();

      const result = await controller.services();

      expect(result).toStrictEqual({ posts: postsPing, users: usersPing });
      expect(servicePingResponseSchema.parse(result.users)).toStrictEqual(usersPing);
      expect(servicePingResponseSchema.parse(result.posts)).toStrictEqual(postsPing);
    });
  });

  describe('ready', () => {
    it('returns checks when every service is ready', async () => {
      expect.hasAssertions();

      const result = await controller.ready();
      const [usersCheck] = result.checks;

      expect(result.status).toBe('ok');
      expect(result.checks).toStrictEqual([usersReadiness, postsReadiness]);
      expect(serviceReadinessResponseSchema.parse(usersCheck)).toStrictEqual(usersReadiness);
    });

    it('returns 503 when a service reports an error', async () => {
      expect.hasAssertions();

      posts = createClient({
        [PostsPatterns.Readiness]: {
          database: 'error',
          service: QUEUES.posts,
          status: 'error',
          timestamp,
        },
      });

      const module = await createModule(users, posts);
      controller = module.get(HealthController);

      const error = await captureError(controller.ready());
      assertServiceUnavailable(error);

      expect(error.getStatus()).toBe(HTTP_STATUS_SERVICE_UNAVAILABLE);
      expect(error.getResponse()).toMatchObject({
        checks: [
          usersReadiness,
          {
            database: 'error',
            service: QUEUES.posts,
            status: 'error',
          },
        ],
        status: 'error',
      });
    });

    it('returns 503 when an RPC call fails', async () => {
      expect.hasAssertions();

      users = createFailingClient('rabbitmq is unavailable');

      const module = await createModule(users, posts);
      controller = module.get(HealthController);

      const error = await captureError(controller.ready());
      assertServiceUnavailable(error);

      expect(error.getStatus()).toBe(HTTP_STATUS_SERVICE_UNAVAILABLE);
      expect(error.getResponse()).toMatchObject({
        checks: [
          {
            database: 'error',
            service: QUEUES.users,
            status: 'error',
          },
          postsReadiness,
        ],
        status: 'error',
      });
    });
  });
});
