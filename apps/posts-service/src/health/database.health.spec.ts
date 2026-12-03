import { HealthIndicatorService } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health';
import { PrismaService } from '../prisma/prisma.service';

function createPrisma(queryRaw: () => Promise<unknown>): PrismaService {
  return { $queryRaw: queryRaw } as unknown as PrismaService;
}

describe('DatabaseHealthIndicator', () => {
  it('reports up when the query succeeds', async () => {
    expect.hasAssertions();

    const indicator = new DatabaseHealthIndicator(
      new HealthIndicatorService(),
      createPrisma(() => Promise.resolve([{ '?column?': 1 }])),
    );

    await expect(indicator.ping('database')).resolves.toMatchObject({
      database: { status: 'up' },
    });
  });

  it('reports down when the query fails', async () => {
    expect.hasAssertions();

    const indicator = new DatabaseHealthIndicator(
      new HealthIndicatorService(),
      createPrisma(() => Promise.reject(new Error('database is unavailable'))),
    );

    await expect(indicator.ping('database')).resolves.toMatchObject({
      database: {
        message: 'database is unavailable',
        status: 'down',
      },
    });
  });
});
