/* eslint-disable eslint/max-lines, eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null */
import {
  type AuthContext,
  PERMISSIONS,
  postsContract,
  PostsPatterns,
  PROFILE_ERROR_CODES,
} from '@social-network/contracts';
import type { AuthRpcClient } from './auth-rpc.client';
import { PostsRepository, type PostViewRecord } from './posts.repository';
import { PostsService } from './posts.service';
import type { UsersRpcClient } from './users-rpc.client';

const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const authorId = '019a8f5c-0000-7000-8000-000000000002';
const sessionId = '019a8f5c-0000-7000-8000-000000000003';
const tokenId = '019a8f5c-0000-7000-8000-000000000004';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const now = new Date('2026-12-12T00:00:00.000Z');

const record: PostViewRecord = {
  createdAt: now,
  id: postId,
  likeCount: 2,
  likedByMe: false,
  text: 'Hello feed',
  updatedAt: now,
  userId: authorId,
};

function auth(permissions: string[], userId = viewerId): AuthContext {
  return {
    principal: {
      permissions,
      roles: ['user'],
      sessionId,
      tokenId,
      userId,
    },
  };
}

function createHarness(): {
  auth: jest.Mocked<AuthRpcClient>;
  posts: jest.Mocked<PostsRepository>;
  service: PostsService;
  users: jest.Mocked<UsersRpcClient>;
} {
  const posts = {
    create: jest.fn(),
    delete: jest.fn(),
    feed: jest.fn(),
    findById: jest.fn(),
    like: jest.fn(),
    listByUser: jest.fn(),
    reconcileLikeCounts: jest.fn(),
    unlike: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<PostsRepository>;
  const authClient = { checkPermission: jest.fn() } as unknown as jest.Mocked<AuthRpcClient>;
  const users = {
    canViewContent: jest.fn(),
    feedSources: jest.fn(),
  } as unknown as jest.Mocked<UsersRpcClient>;

  return {
    auth: authClient,
    posts,
    service: new PostsService(posts, authClient, users),
    users,
  };
}

describe('PostsService', () => {
  it('creates a post and maps the contract shape', async () => {
    expect.hasAssertions();

    const { auth: authClient, posts, service } = createHarness();
    posts.create.mockResolvedValue(record);

    const result = await service.create({
      auth: auth([PERMISSIONS.PostCreate]),
      text: 'Hello feed',
    });

    expect(posts.create).toHaveBeenCalledWith(viewerId, 'Hello feed');
    expect(authClient.checkPermission).not.toHaveBeenCalled();
    expect(result).toStrictEqual({
      data: {
        authorId,
        createdAt: now.toISOString(),
        id: postId,
        likeCount: 2,
        likedByMe: false,
        text: 'Hello feed',
        updatedAt: now.toISOString(),
      },
      ok: true,
    });
    expect(postsContract[PostsPatterns.Create].response.parse(result)).toStrictEqual(result);
  });

  it('falls back to auth.checkPermission when the permission is missing', async () => {
    expect.hasAssertions();

    const { auth: authClient, posts, service } = createHarness();
    authClient.checkPermission.mockResolvedValue(true);
    posts.create.mockResolvedValue(record);

    const result = await service.create({ auth: auth([]), text: 'Hello feed' });

    expect(authClient.checkPermission).toHaveBeenCalledWith(viewerId, PERMISSIONS.PostCreate);
    expect(result).toMatchObject({ ok: true });
  });

  it('denies a request when the permission check fails', async () => {
    expect.hasAssertions();

    const { auth: authClient, posts, service } = createHarness();
    authClient.checkPermission.mockResolvedValue(false);

    await expect(service.create({ auth: auth([]), text: 'Hello feed' })).resolves.toStrictEqual({
      error: { code: 'auth.permission_denied', message: 'Permission is denied' },
      ok: false,
    });
    expect(posts.create).not.toHaveBeenCalled();
  });

  it('rejects updates from a non-author', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    posts.findById.mockResolvedValue(record);

    await expect(
      service.update({
        auth: auth([PERMISSIONS.PostUpdate]),
        postId,
        text: 'Changed',
      }),
    ).resolves.toStrictEqual({
      error: { code: 'posts.forbidden', message: 'Only the author can update this post' },
      ok: false,
    });
    expect(posts.update).not.toHaveBeenCalled();
  });

  it('updates an own post', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    const ownRecord = { ...record, userId: viewerId };
    posts.findById.mockResolvedValue(ownRecord);
    posts.update.mockResolvedValue({ ...ownRecord, likedByMe: true });

    const result = await service.update({
      auth: auth([PERMISSIONS.PostUpdate]),
      postId,
      text: 'Changed',
    });

    expect(posts.update).toHaveBeenCalledWith(postId, 'Changed', viewerId);
    expect(result).toMatchObject({ data: { likedByMe: true, text: 'Hello feed' }, ok: true });
  });

  it('rejects deletes from a non-author', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    posts.findById.mockResolvedValue(record);

    await expect(
      service.delete({ auth: auth([PERMISSIONS.PostDelete]), postId }),
    ).resolves.toStrictEqual({
      error: { code: 'posts.forbidden', message: 'Only the author can delete this post' },
      ok: false,
    });
    expect(posts.delete).not.toHaveBeenCalled();
  });

  it('deletes an own post', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    posts.findById.mockResolvedValue({ ...record, userId: viewerId });

    await expect(
      service.delete({ auth: auth([PERMISSIONS.PostDelete]), postId }),
    ).resolves.toStrictEqual({ data: { success: true }, ok: true });
    expect(posts.delete).toHaveBeenCalledWith(postId);
  });

  it('returns not_found for a missing post', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    posts.findById.mockResolvedValue(null);

    await expect(
      service.get({ auth: auth([PERMISSIONS.PostRead]), postId }),
    ).resolves.toMatchObject({
      error: { code: 'posts.not_found' },
      ok: false,
    });
  });

  it('hides a post from a viewer that cannot see the author content', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    posts.findById.mockResolvedValue(record);
    users.canViewContent.mockResolvedValue(false);

    await expect(
      service.get({ auth: auth([PERMISSIONS.PostRead]), postId }),
    ).resolves.toStrictEqual({
      error: { code: PROFILE_ERROR_CODES.Hidden, message: 'Profile content is hidden' },
      ok: false,
    });
    expect(users.canViewContent).toHaveBeenCalledWith(viewerId, authorId);
  });

  it('returns a visible post', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    posts.findById.mockResolvedValue(record);
    users.canViewContent.mockResolvedValue(true);

    await expect(
      service.get({ auth: auth([PERMISSIONS.PostRead]), postId }),
    ).resolves.toMatchObject({ data: { id: postId }, ok: true });
  });

  it('likes a visible post', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    posts.findById.mockResolvedValue(record);
    users.canViewContent.mockResolvedValue(true);
    posts.like.mockResolvedValue({ likeCount: 3, liked: true });

    await expect(
      service.like({ auth: auth([PERMISSIONS.PostLike]), postId }),
    ).resolves.toStrictEqual({ data: { likeCount: 3, liked: true }, ok: true });
    expect(posts.like).toHaveBeenCalledWith(viewerId, postId);
  });

  it('rejects liking a hidden post', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    posts.findById.mockResolvedValue(record);
    users.canViewContent.mockResolvedValue(false);

    await expect(
      service.like({ auth: auth([PERMISSIONS.PostLike]), postId }),
    ).resolves.toMatchObject({ error: { code: PROFILE_ERROR_CODES.Hidden }, ok: false });
    expect(posts.like).not.toHaveBeenCalled();
  });

  it('unlikes a visible post', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    posts.findById.mockResolvedValue(record);
    users.canViewContent.mockResolvedValue(true);
    posts.unlike.mockResolvedValue({ likeCount: 2, liked: false });

    await expect(
      service.unlike({ auth: auth([PERMISSIONS.PostLike]), postId }),
    ).resolves.toStrictEqual({ data: { likeCount: 2, liked: false }, ok: true });
    expect(posts.unlike).toHaveBeenCalledWith(viewerId, postId);
  });

  it('adds the viewer to the feed sources and deduplicates them', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    users.feedSources.mockResolvedValue([authorId, viewerId, authorId]);
    posts.feed.mockResolvedValue({ items: [record], nextCursor: 'next-cursor' });

    const result = await service.feed({
      auth: auth([PERMISSIONS.PostRead]),
      cursor: 'cursor',
      limit: 20,
    });

    expect(users.feedSources).toHaveBeenCalledWith(viewerId);
    expect(posts.feed).toHaveBeenCalledWith([viewerId, authorId], viewerId, 20, 'cursor');
    expect(result).toStrictEqual({
      data: {
        items: [
          {
            authorId,
            createdAt: now.toISOString(),
            id: postId,
            likeCount: 2,
            likedByMe: false,
            text: 'Hello feed',
            updatedAt: now.toISOString(),
          },
        ],
        nextCursor: 'next-cursor',
      },
      ok: true,
    });
  });

  it('hides a user timeline when the viewer cannot see the author content', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    users.canViewContent.mockResolvedValue(false);

    await expect(
      service.userPosts({ auth: auth([PERMISSIONS.PostRead]), limit: 20, userId: authorId }),
    ).resolves.toMatchObject({ error: { code: PROFILE_ERROR_CODES.Hidden }, ok: false });
    expect(posts.listByUser).not.toHaveBeenCalled();
  });

  it('returns a visible user timeline with cursor pagination', async () => {
    expect.hasAssertions();

    const { posts, service, users } = createHarness();
    users.canViewContent.mockResolvedValue(true);
    posts.listByUser.mockResolvedValue({ items: [record], nextCursor: null });

    await expect(
      service.userPosts({
        auth: auth([PERMISSIONS.PostRead]),
        cursor: 'cursor',
        limit: 10,
        userId: authorId,
      }),
    ).resolves.toMatchObject({ data: { nextCursor: null }, ok: true });
    expect(posts.listByUser).toHaveBeenCalledWith(authorId, viewerId, 10, 'cursor');
  });

  it('reconciles like counts for an admin', async () => {
    expect.hasAssertions();

    const { posts, service } = createHarness();
    posts.reconcileLikeCounts.mockResolvedValue(4);

    await expect(
      service.reconcileLikeCounts({ auth: auth([PERMISSIONS.AdminManage]) }),
    ).resolves.toStrictEqual({ data: { postsUpdated: 4 }, ok: true });
  });

  it('denies reconciliation to a non-admin', async () => {
    expect.hasAssertions();

    const { auth: authClient, posts, service } = createHarness();
    authClient.checkPermission.mockResolvedValue(false);

    await expect(service.reconcileLikeCounts({ auth: auth([]) })).resolves.toMatchObject({
      error: { code: 'auth.permission_denied' },
      ok: false,
    });
    expect(posts.reconcileLikeCounts).not.toHaveBeenCalled();
  });
});
