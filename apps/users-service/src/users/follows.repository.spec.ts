/* eslint-disable eslint/no-magic-numbers */
import type { PrismaService } from '../prisma/prisma.service';
import { FollowsRepository } from './follows.repository';

const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const friendId = '019a8f5c-0000-7000-8000-000000000002';
const followerId = '019a8f5c-0000-7000-8000-000000000003';
const followingId = '019a8f5c-0000-7000-8000-000000000004';
const noneId = '019a8f5c-0000-7000-8000-000000000005';

function createRepository(followFindMany: jest.Mock): FollowsRepository {
  return new FollowsRepository({
    follow: { findMany: followFindMany },
  } as unknown as PrismaService);
}

describe('FollowsRepository', () => {
  describe('relationships', () => {
    it('computes all relationship kinds in one query', async () => {
      expect.hasAssertions();

      const followFindMany = jest.fn().mockResolvedValue([
        { followerId: viewerId, followingId: friendId },
        { followerId: friendId, followingId: viewerId },
        { followerId: viewerId, followingId: followerId },
        { followerId: followingId, followingId: viewerId },
      ]);
      const repository = createRepository(followFindMany);

      const relationships = await repository.relationships(viewerId, [
        viewerId,
        friendId,
        followerId,
        followingId,
        noneId,
      ]);

      expect(followFindMany).toHaveBeenCalledTimes(1);
      expect([...relationships]).toStrictEqual([
        [viewerId, 'self'],
        [friendId, 'friend'],
        [followerId, 'follower'],
        [followingId, 'following'],
        [noneId, 'none'],
      ]);
    });

    it('skips the query when only the viewer is requested', async () => {
      expect.hasAssertions();

      const followFindMany = jest.fn();
      const repository = createRepository(followFindMany);

      const relationships = await repository.relationships(viewerId, [viewerId]);

      expect(followFindMany).not.toHaveBeenCalled();
      expect(relationships.get(viewerId)).toBe('self');
    });
  });

  describe('feedSources', () => {
    it('includes public authors and private authors who follow back', async () => {
      expect.hasAssertions();

      const followFindMany = jest.fn().mockResolvedValue([
        {
          following: {
            following: [],
            id: '019a8f5c-0000-7000-8000-000000000010',
            isPrivate: false,
          },
        },
        {
          following: {
            following: [{ followingId: viewerId }],
            id: '019a8f5c-0000-7000-8000-000000000011',
            isPrivate: true,
          },
        },
        {
          following: {
            following: [],
            id: '019a8f5c-0000-7000-8000-000000000012',
            isPrivate: true,
          },
        },
      ]);
      const repository = createRepository(followFindMany);

      await expect(repository.feedSources(viewerId)).resolves.toStrictEqual([
        '019a8f5c-0000-7000-8000-000000000010',
        '019a8f5c-0000-7000-8000-000000000011',
      ]);
      expect(followFindMany).toHaveBeenCalledWith({
        select: {
          following: {
            select: {
              following: {
                select: { followingId: true },
                where: { followingId: viewerId },
              },
              id: true,
              isPrivate: true,
            },
          },
        },
        where: { followerId: viewerId },
      });
    });
  });
});
