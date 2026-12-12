/* eslint-disable eslint/max-params, eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import type { Audience } from '@social-network/contracts';
import { PrismaService } from '../prisma/prisma.service';

export interface UserRecord {
  bio: string | null;
  bioVisibility: Audience;
  birthday: Date | null;
  birthdayVisibility: Audience;
  createdAt: Date;
  displayName: string | null;
  displayNameVisibility: Audience;
  email: string;
  followListsVisibility: Audience;
  followersCount: number;
  followingCount: number;
  id: string;
  isPrivate: boolean;
  passwordHash: string;
  updatedAt: Date;
  username: string;
  usernameLower: string;
}

export interface UserWithFollowState {
  isFollowing: boolean;
  user: UserRecord;
}

export interface UserPage {
  items: UserWithFollowState[];
  nextCursor: string | null;
}

export interface ProfileInput {
  bio?: string | null;
  birthday?: Date | null;
  displayName?: string | null;
}

export interface IdentityInput {
  email?: string;
  username?: string;
  usernameLower?: string;
}

export interface PrivacyInput {
  bioVisibility?: Audience;
  birthdayVisibility?: Audience;
  displayNameVisibility?: Audience;
  followListsVisibility?: Audience;
  isPrivate?: boolean;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByIds(ids: string[]): Promise<UserRecord[]> {
    return this.prisma.user.findMany({ where: { id: { in: ids } } });
  }

  findByUsername(username: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  findByUsernameLower(usernameLower: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { usernameLower } });
  }

  create(input: {
    email: string;
    passwordHash: string;
    username: string;
    usernameLower: string;
  }): Promise<UserRecord> {
    return this.prisma.user.create({ data: input });
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      data: { passwordHash },
      where: { id: userId },
    });
  }

  updateProfile(userId: string, input: ProfileInput): Promise<UserRecord> {
    return this.prisma.user.update({
      data: input,
      where: { id: userId },
    });
  }

  updatePrivacy(userId: string, input: PrivacyInput): Promise<UserRecord> {
    return this.prisma.user.update({
      data: input,
      where: { id: userId },
    });
  }

  updateIdentity(userId: string, input: IdentityInput): Promise<UserRecord> {
    return this.prisma.user.update({
      data: input,
      where: { id: userId },
    });
  }

  async deleteById(userId: string): Promise<void> {
    await this.prisma.user.delete({ where: { id: userId } });
  }

  reconcileCounters(): Promise<number> {
    return this.prisma.$executeRaw`
      UPDATE "users" AS u
      SET "followers_count" = (
            SELECT COUNT(*)::int FROM "follows" AS f WHERE f."following_id" = u."id"
          ),
          "following_count" = (
            SELECT COUNT(*)::int FROM "follows" AS f WHERE f."follower_id" = u."id"
          )
      WHERE u."followers_count" <> (
              SELECT COUNT(*)::int FROM "follows" AS f WHERE f."following_id" = u."id"
            )
         OR u."following_count" <> (
              SELECT COUNT(*)::int FROM "follows" AS f WHERE f."follower_id" = u."id"
            )
    `;
  }

  async search(query: string, viewerId: string, limit: number, cursor?: string): Promise<UserPage> {
    const normalizedQuery = query.toLowerCase();
    const users = await this.prisma.user.findMany({
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
      include: {
        followers: {
          select: { followerId: true },
          where: { followerId: viewerId },
        },
      },
      orderBy: { usernameLower: 'asc' },
      take: limit + 1,
      where: {
        OR: [
          { displayName: { contains: query, mode: 'insensitive' } },
          { usernameLower: { contains: normalizedQuery } },
        ],
      },
    });

    return this.toPage(users, limit);
  }

  async listFollowers(
    userId: string,
    viewerId: string,
    limit: number,
    cursor?: string,
  ): Promise<UserPage> {
    const follows = await this.prisma.follow.findMany({
      ...(cursor === undefined
        ? {}
        : { cursor: { followerId_followingId: decodeFollowCursor(cursor) }, skip: 1 }),
      include: {
        follower: {
          include: {
            followers: {
              select: { followerId: true },
              where: { followerId: viewerId },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { followerId: 'desc' }],
      take: limit + 1,
      where: { followingId: userId },
    });

    return this.toFollowPage(
      follows.map((follow) => ({
        isFollowing: follow.follower.followers.length > 0,
        user: follow.follower,
      })),
      follows,
      limit,
    );
  }

  async listFollowing(
    userId: string,
    viewerId: string,
    limit: number,
    cursor?: string,
  ): Promise<UserPage> {
    const follows = await this.prisma.follow.findMany({
      ...(cursor === undefined
        ? {}
        : { cursor: { followerId_followingId: decodeFollowCursor(cursor) }, skip: 1 }),
      include: {
        following: {
          include: {
            followers: {
              select: { followerId: true },
              where: { followerId: viewerId },
            },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { followingId: 'desc' }],
      take: limit + 1,
      where: { followerId: userId },
    });

    return this.toFollowPage(
      follows.map((follow) => ({
        isFollowing: follow.following.followers.length > 0,
        user: follow.following,
      })),
      follows,
      limit,
    );
  }

  private toPage(
    users: (UserRecord & { followers: { followerId: string }[] })[],
    limit: number,
  ): UserPage {
    const hasNextPage = users.length > limit;
    const page = hasNextPage ? users.slice(0, limit) : users;

    return {
      items: page.map((user) => ({
        isFollowing: user.followers.length > 0,
        user,
      })),
      nextCursor: hasNextPage ? (page.at(-1)?.id ?? null) : null,
    };
  }

  private toFollowPage(
    items: UserWithFollowState[],
    follows: { followerId: string; followingId: string }[],
    limit: number,
  ): UserPage {
    const hasNextPage = items.length > limit;
    const page = hasNextPage ? items.slice(0, limit) : items;
    const lastFollow = hasNextPage ? follows.at(limit - 1) : undefined;

    return {
      items: page,
      nextCursor: lastFollow === undefined ? null : encodeFollowCursor(lastFollow),
    };
  }
}

export interface FollowCursor {
  followerId: string;
  followingId: string;
}

export function encodeFollowCursor(cursor: FollowCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeFollowCursor(cursor: string): FollowCursor {
  const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('followerId' in parsed) ||
    !('followingId' in parsed) ||
    typeof parsed.followerId !== 'string' ||
    typeof parsed.followingId !== 'string'
  ) {
    throw new Error('Invalid follow cursor');
  }

  return { followerId: parsed.followerId, followingId: parsed.followingId };
}

export function isUniqueConstraintError(error: unknown): error is { meta?: { target?: string[] } } {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }

  return error.code === 'P2002';
}
