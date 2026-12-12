/* eslint-disable eslint/no-magic-numbers, promise/prefer-await-to-callbacks, typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, unicorn/no-null */
import { POST_EVENT_TYPES, postLikeEventSchema } from '@social-network/contracts';
import type { PrismaService } from '../prisma/prisma.service';
import { PostsRepository } from './posts.repository';

const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const authorId = '019a8f5c-0000-7000-8000-000000000002';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const secondPostId = '019a8f5c-0000-7000-8000-000000000011';
const thirdPostId = '019a8f5c-0000-7000-8000-000000000012';
const createdAt = new Date('2026-12-12T00:00:00.000Z');
const updatedAt = new Date('2026-12-12T00:00:01.000Z');

function postRow(
  id: string,
  userId = authorId,
): {
  createdAt: Date;
  id: string;
  likeCount: number;
  text: string;
  updatedAt: Date;
  userId: string;
} {
  return {
    createdAt,
    id,
    likeCount: 0,
    text: 'Hello feed',
    updatedAt,
    userId,
  };
}

interface TransactionMock {
  like: { count: jest.Mock; createMany: jest.Mock; deleteMany: jest.Mock };
  outboxEvent: { create: jest.Mock };
}

interface PrismaMock {
  $executeRaw: jest.Mock;
  $transaction: jest.Mock;
  post: {
    create: jest.Mock;
    delete: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
  };
}

function createHarness(): {
  post: PrismaMock['post'];
  repository: PostsRepository;
  tx: TransactionMock;
} {
  const tx: TransactionMock = {
    like: { count: jest.fn(), createMany: jest.fn(), deleteMany: jest.fn() },
    outboxEvent: { create: jest.fn() },
  };
  const post = {
    create: jest.fn(),
    delete: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
  };
  const prisma: PrismaMock = {
    $executeRaw: jest.fn(),
    $transaction: jest.fn(),
    post,
  };

  prisma.$transaction.mockImplementation((callback: (client: TransactionMock) => unknown) =>
    callback(tx),
  );

  return {
    post,
    repository: new PostsRepository(prisma as unknown as PrismaService),
    tx,
  };
}

describe('PostsRepository', () => {
  it('creates a post for the author', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.create.mockResolvedValue(postRow(postId));

    await expect(repository.create(authorId, 'Hello feed')).resolves.toMatchObject({
      id: postId,
      userId: authorId,
    });
    expect(post.create).toHaveBeenCalledWith({
      data: { text: 'Hello feed', userId: authorId },
    });
  });

  it('maps the viewer like state when reading a post', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.findUnique.mockResolvedValue({ ...postRow(postId), likes: [{ userId: viewerId }] });

    await expect(repository.findById(postId, viewerId)).resolves.toMatchObject({
      id: postId,
      likedByMe: true,
    });
    expect(post.findUnique).toHaveBeenCalledWith({
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      where: { id: postId },
    });
  });

  it('returns null for a missing post', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.findUnique.mockResolvedValue(null);

    await expect(repository.findById(postId, viewerId)).resolves.toBeNull();
  });

  it('paginates the feed by post id with a stable ordering', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.findMany.mockResolvedValue([
      { ...postRow(postId), likes: [] },
      { ...postRow(secondPostId), likes: [{ userId: viewerId }] },
      { ...postRow(thirdPostId), likes: [] },
    ]);

    const page = await repository.feed([authorId, viewerId], viewerId, 2);

    expect(post.findMany).toHaveBeenCalledWith({
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 3,
      where: { userId: { in: [authorId, viewerId] } },
    });
    expect(page).toStrictEqual({
      items: [
        { ...postRow(postId), likedByMe: false },
        { ...postRow(secondPostId), likedByMe: true },
      ],
      nextCursor: secondPostId,
    });
  });

  it('uses the cursor for the next feed page', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.findMany.mockResolvedValue([]);

    await repository.feed([authorId], viewerId, 20, secondPostId);

    expect(post.findMany).toHaveBeenCalledWith({
      cursor: { id: secondPostId },
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 1,
      take: 21,
      where: { userId: { in: [authorId] } },
    });
  });

  it('paginates a user timeline and returns no cursor on the last page', async () => {
    expect.hasAssertions();

    const { post, repository } = createHarness();
    post.findMany.mockResolvedValue([{ ...postRow(postId), likes: [] }]);

    const page = await repository.listByUser(authorId, viewerId, 20);

    expect(post.findMany).toHaveBeenCalledWith({
      include: { likes: { select: { userId: true }, where: { userId: viewerId } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 21,
      where: { userId: authorId },
    });
    expect(page.nextCursor).toBeNull();
  });

  it('writes a like and an outbox event only once', async () => {
    expect.hasAssertions();

    const { repository, tx } = createHarness();
    tx.like.createMany.mockResolvedValue({ count: 1 });
    tx.like.count.mockResolvedValue(1);

    await expect(repository.like(viewerId, postId)).resolves.toStrictEqual({
      likeCount: 1,
      liked: true,
    });

    expect(tx.like.createMany).toHaveBeenCalledWith({
      data: [{ postId, userId: viewerId }],
      skipDuplicates: true,
    });
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);

    const outboxData = tx.outboxEvent.create.mock.calls[0]?.[0]?.data;

    expect(outboxData).toMatchObject({
      aggregateId: postId,
      eventType: POST_EVENT_TYPES.Liked,
    });
    expect(postLikeEventSchema.parse(outboxData.payload)).toStrictEqual(outboxData.payload);
  });

  it('does not write another outbox event for an idempotent like', async () => {
    expect.hasAssertions();

    const { repository, tx } = createHarness();
    tx.like.createMany.mockResolvedValue({ count: 0 });
    tx.like.count.mockResolvedValue(3);

    await expect(repository.like(viewerId, postId)).resolves.toStrictEqual({
      likeCount: 3,
      liked: true,
    });
    expect(tx.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('writes an unlike and an outbox event only once', async () => {
    expect.hasAssertions();

    const { repository, tx } = createHarness();
    tx.like.deleteMany.mockResolvedValue({ count: 1 });
    tx.like.count.mockResolvedValue(0);

    await expect(repository.unlike(viewerId, postId)).resolves.toStrictEqual({
      likeCount: 0,
      liked: false,
    });

    expect(tx.like.deleteMany).toHaveBeenCalledWith({
      where: { postId, userId: viewerId },
    });

    const outboxData = tx.outboxEvent.create.mock.calls[0]?.[0]?.data;

    expect(outboxData).toMatchObject({
      aggregateId: postId,
      eventType: POST_EVENT_TYPES.Unliked,
    });
    expect(postLikeEventSchema.parse(outboxData.payload)).toStrictEqual(outboxData.payload);
  });

  it('does not write another outbox event for an idempotent unlike', async () => {
    expect.hasAssertions();

    const { repository, tx } = createHarness();
    tx.like.deleteMany.mockResolvedValue({ count: 0 });
    tx.like.count.mockResolvedValue(0);

    await repository.unlike(viewerId, postId);

    expect(tx.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('reconciles like counts with one statement', async () => {
    expect.hasAssertions();

    const executeRaw = jest.fn().mockResolvedValue(2);
    const prisma = {
      $executeRaw: executeRaw,
    } as unknown as PrismaService;
    const repository = new PostsRepository(prisma);

    await expect(repository.reconcileLikeCounts()).resolves.toBe(2);
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });
});
