/* eslint-disable promise/prefer-await-to-callbacks */
import { POST_EVENT_TYPES, type PostLikeEvent } from '@social-network/contracts';
import type { PrismaService } from '../prisma/prisma.service';
import { PostEventsConsumer } from './post-events.consumer';

const eventId = '019a8f5c-0000-7000-8000-000000000020';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const userId = '019a8f5c-0000-7000-8000-000000000001';
const occurredAt = '2026-12-12T00:00:00.000Z';

const likedEvent: PostLikeEvent = {
  eventId,
  occurredAt,
  postId,
  type: POST_EVENT_TYPES.Liked,
  userId,
  version: 1,
};

interface TransactionMock {
  post: { updateMany: jest.Mock };
  processedEvent: { createMany: jest.Mock };
}

interface PrismaMock {
  $transaction: jest.Mock;
}

function createHarness(): {
  consumer: PostEventsConsumer;
  createMany: jest.Mock;
  transaction: jest.Mock;
  updateMany: jest.Mock;
} {
  const createMany = jest.fn().mockResolvedValue({ count: 1 });
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const tx: TransactionMock = {
    post: { updateMany },
    processedEvent: { createMany },
  };
  const prisma: PrismaMock = { $transaction: jest.fn() };

  prisma.$transaction.mockImplementation((callback: (client: TransactionMock) => unknown) =>
    callback(tx),
  );

  return {
    consumer: new PostEventsConsumer(prisma as unknown as PrismaService),
    createMany,
    transaction: prisma.$transaction,
    updateMany,
  };
}

describe('PostEventsConsumer', () => {
  it('ignores an invalid payload', async () => {
    expect.hasAssertions();

    const { consumer, transaction } = createHarness();

    await consumer.handleLiked({ eventId, postId, type: 'post.edited' });

    expect(transaction).not.toHaveBeenCalled();
  });

  it('increments the like count once per event', async () => {
    expect.hasAssertions();

    const { consumer, createMany, updateMany } = createHarness();

    await consumer.handleLiked(likedEvent);

    expect(createMany).toHaveBeenCalledWith({
      data: [{ eventId }],
      skipDuplicates: true,
    });
    expect(updateMany).toHaveBeenCalledWith({
      data: { likeCount: { increment: 1 } },
      where: { id: postId },
    });
  });

  it('decrements the like count with a lower bound', async () => {
    expect.hasAssertions();

    const { consumer, updateMany } = createHarness();

    await consumer.handleUnliked({ ...likedEvent, type: POST_EVENT_TYPES.Unliked });

    expect(updateMany).toHaveBeenCalledWith({
      data: { likeCount: { decrement: 1 } },
      where: { id: postId, likeCount: { gt: 0 } },
    });
  });

  it('skips an already processed event', async () => {
    expect.hasAssertions();

    const { consumer, createMany, updateMany } = createHarness();
    createMany.mockResolvedValue({ count: 0 });

    await consumer.handleLiked(likedEvent);

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('records the event even when the post no longer exists', async () => {
    expect.hasAssertions();

    const { consumer, createMany, updateMany } = createHarness();
    updateMany.mockResolvedValue({ count: 0 });

    await expect(consumer.handleLiked(likedEvent)).resolves.toBeUndefined();
    expect(createMany).toHaveBeenCalledWith({
      data: [{ eventId }],
      skipDuplicates: true,
    });
  });
});
