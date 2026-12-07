/* eslint-disable eslint/no-magic-numbers */
import { Injectable } from '@nestjs/common';
import type { FollowState } from '@social-network/contracts';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FollowsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    if (followerId === followingId) {
      return false;
    }

    const follow = await this.prisma.follow.findUnique({
      where: { followerId_followingId: { followerId, followingId } },
    });

    return follow !== null;
  }

  follow(followerId: string, followingId: string): Promise<FollowState> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.follow.createMany({
        data: [{ followerId, followingId }],
        skipDuplicates: true,
      });

      if (created.count > 0) {
        await tx.user.update({
          data: { followersCount: { increment: 1 } },
          where: { id: followingId },
        });
        await tx.user.update({
          data: { followingCount: { increment: 1 } },
          where: { id: followerId },
        });
      }

      const target = await tx.user.findUniqueOrThrow({
        select: { followersCount: true },
        where: { id: followingId },
      });

      return { followersCount: target.followersCount, following: true };
    });
  }

  unfollow(followerId: string, followingId: string): Promise<FollowState> {
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.follow.deleteMany({
        where: { followerId, followingId },
      });

      if (deleted.count > 0) {
        await tx.user.updateMany({
          data: { followersCount: { decrement: 1 } },
          where: { followersCount: { gt: 0 }, id: followingId },
        });
        await tx.user.updateMany({
          data: { followingCount: { decrement: 1 } },
          where: { followingCount: { gt: 0 }, id: followerId },
        });
      }

      const target = await tx.user.findUniqueOrThrow({
        select: { followersCount: true },
        where: { id: followingId },
      });

      return { followersCount: target.followersCount, following: false };
    });
  }
}
