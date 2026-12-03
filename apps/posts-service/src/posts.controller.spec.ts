import {
  postsContract,
  PostsPatterns,
  QUEUES,
  servicePingResponseSchema,
  serviceReadinessResponseSchema,
} from '@social-network/contracts';
import { PostsController } from './posts.controller';
import { PrismaService } from './prisma/prisma.service';

function createPrisma(queryRaw: () => Promise<unknown>): PrismaService {
  return { $queryRaw: queryRaw } as unknown as PrismaService;
}

describe('PostsController', () => {
  describe('ping', () => {
    it('returns a contract-compatible response', () => {
      expect.hasAssertions();

      const controller = new PostsController(createPrisma(() => Promise.resolve([])));
      const response = controller.ping();

      expect(servicePingResponseSchema.parse(response)).toStrictEqual(response);
      expect(postsContract[PostsPatterns.Ping].response.parse(response)).toStrictEqual(response);
      expect(response).toMatchObject({ service: QUEUES.posts, status: 'ok' });
    });
  });

  describe('readiness', () => {
    it('reports a healthy database', async () => {
      expect.hasAssertions();

      const controller = new PostsController(
        createPrisma(() => Promise.resolve([{ '?column?': 1 }])),
      );
      const response = await controller.readiness();

      expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
      expect(postsContract[PostsPatterns.Readiness].response.parse(response)).toStrictEqual(
        response,
      );
      expect(response).toMatchObject({
        database: 'ok',
        service: QUEUES.posts,
        status: 'ok',
      });
    });

    it('reports a database failure', async () => {
      expect.hasAssertions();

      const controller = new PostsController(
        createPrisma(() => Promise.reject(new Error('database is unavailable'))),
      );
      const response = await controller.readiness();

      expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
      expect(response).toMatchObject({
        database: 'error',
        service: QUEUES.posts,
        status: 'error',
      });
    });
  });
});
