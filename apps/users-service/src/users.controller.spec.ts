import {
  QUEUES,
  servicePingResponseSchema,
  serviceReadinessResponseSchema,
  usersContract,
  UsersPatterns,
} from '@social-network/contracts';
import { PrismaService } from './prisma/prisma.service';
import { UsersController } from './users.controller';

function createPrisma(queryRaw: () => Promise<unknown>): PrismaService {
  return { $queryRaw: queryRaw } as unknown as PrismaService;
}

describe('UsersController', () => {
  describe('ping', () => {
    it('returns a contract-compatible response', () => {
      expect.hasAssertions();

      const controller = new UsersController(createPrisma(() => Promise.resolve([])));
      const response = controller.ping();

      expect(servicePingResponseSchema.parse(response)).toStrictEqual(response);
      expect(usersContract[UsersPatterns.Ping].response.parse(response)).toStrictEqual(response);
      expect(response).toMatchObject({ service: QUEUES.users, status: 'ok' });
    });
  });

  describe('readiness', () => {
    it('reports a healthy database', async () => {
      expect.hasAssertions();

      const controller = new UsersController(
        createPrisma(() => Promise.resolve([{ '?column?': 1 }])),
      );
      const response = await controller.readiness();

      expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
      expect(usersContract[UsersPatterns.Readiness].response.parse(response)).toStrictEqual(
        response,
      );
      expect(response).toMatchObject({
        database: 'ok',
        service: QUEUES.users,
        status: 'ok',
      });
    });

    it('reports a database failure', async () => {
      expect.hasAssertions();

      const controller = new UsersController(
        createPrisma(() => Promise.reject(new Error('database is unavailable'))),
      );
      const response = await controller.readiness();

      expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
      expect(response).toMatchObject({
        database: 'error',
        service: QUEUES.users,
        status: 'error',
      });
    });
  });
});
