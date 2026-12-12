/* eslint-disable eslint/max-params, eslint/no-magic-numbers, eslint/no-ternary, import/exports-last, import/no-nodejs-modules, unicorn/no-null */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  POST_EVENT_TYPES,
  type PostEventType,
  type PostLikeEvent,
} from '@social-network/contracts';
import { PrismaService } from '../prisma/prisma.service';

export interface PostRecord {
  createdAt: Date;
  id: string;
  likeCount: number;
  text: string;
  updatedAt: Date;
  userId: string;
}

export interface PostViewRecord extends PostRecord {
  likedByMe: boolean;
}

export interface PostPage {
  items: PostViewRecord[];
  nextCursor: string | null;
}

export interface LikeResult {
  likeCount: number;
  liked: boolean;
}

interface PostRow extends PostRecord {
  likes: { userId: string }[];
}

interface OutboxEventData {
  aggregateId: string;
  eventType: PostEventType;
  id: string;
  occurredAt: Date;
  payload: PostLikeEvent;
}

function toView(row: PostRow): PostViewRecord {
  const { likes, ...post } = row;

  return { ...post, likedByMe: likes.length > 0 };
}

function toPage(rows: PostRow[], limit: number): PostPage {
  const hasNextPage = rows.length > limit;
  const page = hasNextPage ? rows.slice(0, limit) : rows;

  return {
    items: page.map((row) => toView(row)),
    nextCursor: hasNextPage ? (page.at(-1)?.id ?? null) : null,
  };
}

function createOutboxData(type: PostEventType, userId: string, postId: string): OutboxEventData {
  const occurredAt = new Date();
  const event: PostLikeEvent = {
    eventId: randomUUID(),
    occurredAt: occurredAt.toISOString(),
    postId,
    type,
    userId,
    version: 1,
  };

  return {
    aggregateId: postId,
    eventType: type,
    id: event.eventId,
    occurredAt,
    payload: event,
  };
}

@Injectable()
export class PostsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, text: string): Promise<PostRecord> {
    return this.prisma.post.create({ data: { text, userId } });
  }

  async findById(postId: string, viewerId: string): Promise<PostViewRecord | null> {
    const post = await this.prisma.post.findUnique({
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      where: { id: postId },
    });

    return post === null ? null : toView(post);
  }

  async update(postId: string, text: string, viewerId: string): Promise<PostViewRecord> {
    const post = await this.prisma.post.update({
      data: { text },
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      where: { id: postId },
    });

    return toView(post);
  }

  async delete(postId: string): Promise<void> {
    await this.prisma.post.delete({ where: { id: postId } });
  }

  async feed(
    authorIds: string[],
    viewerId: string,
    limit: number,
    cursor?: string,
  ): Promise<PostPage> {
    const posts = await this.prisma.post.findMany({
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      where: { userId: { in: authorIds } },
    });

    return toPage(posts, limit);
  }

  async listByUser(
    userId: string,
    viewerId: string,
    limit: number,
    cursor?: string,
  ): Promise<PostPage> {
    const posts = await this.prisma.post.findMany({
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      where: { userId },
    });

    return toPage(posts, limit);
  }

  like(userId: string, postId: string): Promise<LikeResult> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.like.createMany({
        data: [{ postId, userId }],
        skipDuplicates: true,
      });

      if (created.count > 0) {
        await tx.outboxEvent.create({
          data: createOutboxData(POST_EVENT_TYPES.Liked, userId, postId),
        });
      }

      const likeCount = await tx.like.count({ where: { postId } });

      return { likeCount, liked: true };
    });
  }

  unlike(userId: string, postId: string): Promise<LikeResult> {
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.like.deleteMany({ where: { postId, userId } });

      if (deleted.count > 0) {
        await tx.outboxEvent.create({
          data: createOutboxData(POST_EVENT_TYPES.Unliked, userId, postId),
        });
      }

      const likeCount = await tx.like.count({ where: { postId } });

      return { likeCount, liked: false };
    });
  }

  reconcileLikeCounts(): Promise<number> {
    return this.prisma.$executeRaw`
      UPDATE "posts" AS p
      SET "like_count" = counts.like_count
      FROM (
        SELECT p2."id" AS post_id, COUNT(l."user_id")::integer AS like_count
        FROM "posts" AS p2
        LEFT JOIN "likes" AS l ON l."post_id" = p2."id"
        GROUP BY p2."id"
      ) AS counts
      WHERE p."id" = counts.post_id
        AND p."like_count" <> counts.like_count
    `;
  }
}
