/* eslint-disable typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, postsContract, PostsPatterns } from '@social-network/contracts';
import { PostsActionsController } from './posts-actions.controller';
import type { PostsService } from './posts.service';

const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const timestamp = '2026-12-12T00:00:00.000Z';

const auth = {
  principal: {
    permissions: [PERMISSIONS.PostRead, PERMISSIONS.PostLike],
    roles: ['user'],
    sessionId: '019a8f5c-0000-7000-8000-000000000003',
    tokenId: '019a8f5c-0000-7000-8000-000000000004',
    userId: viewerId,
  },
};

const post = {
  authorId: '019a8f5c-0000-7000-8000-000000000002',
  createdAt: timestamp,
  id: postId,
  likeCount: 0,
  likedByMe: false,
  text: 'Hello feed',
  updatedAt: timestamp,
};

function createHarness(): {
  controller: PostsActionsController;
  service: jest.Mocked<PostsService>;
} {
  const service = {
    create: jest.fn(),
    delete: jest.fn(),
    feed: jest.fn(),
    get: jest.fn(),
    like: jest.fn(),
    reconcileLikeCounts: jest.fn(),
    unlike: jest.fn(),
    update: jest.fn(),
    userPosts: jest.fn(),
  } as unknown as jest.Mocked<PostsService>;

  return { controller: new PostsActionsController(service), service };
}

describe('PostsActionsController', () => {
  it('delegates posts.get and returns a contract-compatible post', async () => {
    expect.hasAssertions();

    const { controller, service } = createHarness();
    service.get.mockResolvedValue({ data: post, ok: true });

    const result = await controller.get({ auth, postId });

    expect(service.get).toHaveBeenCalledWith({ auth, postId });
    expect(postsContract[PostsPatterns.Get].response.parse(result)).toStrictEqual(result);
  });

  it('delegates posts.feed and returns a page', async () => {
    expect.hasAssertions();

    const { controller, service } = createHarness();
    service.feed.mockResolvedValue({
      data: { items: [post], nextCursor: null },
      ok: true,
    });

    const result = await controller.feed({ auth, limit: 20 });

    expect(service.feed).toHaveBeenCalledWith({ auth, limit: 20 });
    expect(postsContract[PostsPatterns.Feed].response.parse(result)).toStrictEqual(result);
  });

  it('delegates posts.like and returns the like state', async () => {
    expect.hasAssertions();

    const { controller, service } = createHarness();
    service.like.mockResolvedValue({ data: { likeCount: 1, liked: true }, ok: true });

    const result = await controller.like({ auth, postId });

    expect(service.like).toHaveBeenCalledWith({ auth, postId });
    expect(postsContract[PostsPatterns.Like].response.parse(result)).toStrictEqual(result);
  });

  it('delegates posts.reconcileLikeCounts', async () => {
    expect.hasAssertions();

    const { controller, service } = createHarness();
    service.reconcileLikeCounts.mockResolvedValue({
      data: { postsUpdated: 2 },
      ok: true,
    });

    const result = await controller.reconcileLikeCounts({ auth });

    expect(service.reconcileLikeCounts).toHaveBeenCalledWith({ auth });
    expect(postsContract[PostsPatterns.ReconcileLikeCounts].response.parse(result)).toStrictEqual(
      result,
    );
  });
});
