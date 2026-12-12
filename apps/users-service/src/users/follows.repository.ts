/* eslint-disable eslint/no-magic-numbers */
import { Injectable } from '@nestjs/common';
import type { FollowState, ProfileRelationship } from '@social-network/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { resolveRelationship } from './profile-visibility';

function createRelationshipMap(
  viewerId: string,
  targetIds: string[],
): Map<string, ProfileRelationship> {
  const relationships = new Map<string, ProfileRelationship>();

  for (const targetId of targetIds) {
    if (targetId === viewerId) {
      relationships.set(targetId, 'self');
    } else {
      relationships.set(targetId, 'none');
    }
  }

  return relationships;
}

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

  async relationship(viewerId: string, targetId: string): Promise<ProfileRelationship> {
    const relationships = await this.relationships(viewerId, [targetId]);

    return relationships.get(targetId) ?? 'none';
  }

  async relationships(
    viewerId: string,
    targetIds: string[],
  ): Promise<Map<string, ProfileRelationship>> {
    const uniqueIds = [...new Set(targetIds)];
    const relationships = createRelationshipMap(viewerId, uniqueIds);
    const otherIds = uniqueIds.filter((targetId) => targetId !== viewerId);

    if (otherIds.length === 0) {
      return relationships;
    }

    const rows = await this.loadRelationshipRows(viewerId, otherIds);
    this.applyRelationshipRows({ relationships, rows, targetIds: otherIds, viewerId });

    return relationships;
  }

  private loadRelationshipRows(
    viewerId: string,
    targetIds: string[],
  ): Promise<{ followerId: string; followingId: string }[]> {
    return this.prisma.follow.findMany({
      select: { followerId: true, followingId: true },
      where: {
        OR: [
          { followerId: viewerId, followingId: { in: targetIds } },
          { followerId: { in: targetIds }, followingId: viewerId },
        ],
      },
    });
  }

  private applyRelationshipRows(input: {
    relationships: Map<string, ProfileRelationship>;
    rows: { followerId: string; followingId: string }[];
    targetIds: string[];
    viewerId: string;
  }): void {
    const { relationships, rows, targetIds, viewerId } = input;
    const viewerFollows = new Set<string>();
    const followsViewer = new Set<string>();

    for (const row of rows) {
      if (row.followerId === viewerId) {
        viewerFollows.add(row.followingId);
      } else if (row.followingId === viewerId) {
        followsViewer.add(row.followerId);
      }
    }

    for (const targetId of targetIds) {
      relationships.set(
        targetId,
        resolveRelationship(viewerFollows.has(targetId), followsViewer.has(targetId)),
      );
    }
  }

  async feedSources(viewerId: string): Promise<string[]> {
    const follows = await this.prisma.follow.findMany({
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

    return follows
      .map((follow) => follow.following)
      .filter(
        (author) => author.id !== viewerId && (!author.isPrivate || author.following.length > 0),
      )
      .map((author) => author.id);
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
