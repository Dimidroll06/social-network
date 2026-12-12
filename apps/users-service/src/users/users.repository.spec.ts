/* eslint-disable eslint/no-magic-numbers */
import type { PrismaService } from '../prisma/prisma.service';
import { UsersRepository } from './users.repository';

describe('UsersRepository', () => {
  describe('findByIds', () => {
    it('queries all requested ids at once', async () => {
      expect.hasAssertions();

      const findMany = jest.fn().mockResolvedValue([]);
      const repository = new UsersRepository({
        user: { findMany },
      } as unknown as PrismaService);
      const ids = ['019a8f5c-0000-7000-8000-000000000001', '019a8f5c-0000-7000-8000-000000000002'];

      await repository.findByIds(ids);

      expect(findMany).toHaveBeenCalledWith({ where: { id: { in: ids } } });
    });
  });

  describe('reconcileCounters', () => {
    it('recalculates both counters from follows in one statement', async () => {
      expect.hasAssertions();

      const executeRaw = jest.fn().mockResolvedValue(3);
      const repository = new UsersRepository({
        $executeRaw: executeRaw,
      } as unknown as PrismaService);

      await expect(repository.reconcileCounters()).resolves.toBe(3);
      expect(executeRaw).toHaveBeenCalledTimes(1);

      const [strings] = executeRaw.mock.calls[0] as [TemplateStringsArray];

      expect(strings.join('')).toContain('"followers_count"');
      expect(strings.join('')).toContain('"following_count"');
      expect(strings.join('')).toContain('"follows"');
    });
  });
});
