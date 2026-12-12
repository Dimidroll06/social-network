/* eslint-disable eslint/no-magic-numbers, jest/max-expects, unicorn/no-null */
/* eslint-disable typescript/unbound-method */
import { InternalServerErrorException } from '@nestjs/common';
import { toAuthPrincipal } from '@social-network/auth';
import {
  type AccessTokenClaims,
  PERMISSIONS,
  type Post,
  postViewSchema,
  PROFILE_ERROR_CODES,
  ROLE_CODES,
  type UserProfile,
  type UserSummary,
} from '@social-network/contracts';
import { PostsController } from './posts.controller';
import type { PostsRpcService } from './posts-rpc.service';
import type { UsersRpcService } from '../users/users-rpc.service';

const viewerId = '019a8f5c-0000-7000-8000-000000000003';
const authorId = '019a8f5c-0000-7000-8000-000000000010';
const secondAuthorId = '019a8f5c-0000-7000-8000-000000000011';
const firstPostId = '019a8f5c-0000-7000-8000-000000000021';
const secondPostId = '019a8f5c-0000-7000-8000-000000000022';
const thirdPostId = '019a8f5c-0000-7000-8000-000000000023';

const claims: AccessTokenClaims = {
  aud: 'social-network-api',
  email: 'alice@example.com',
  exp: 1_800_000_000,
  iat: 1_799_999_100,
  iss: 'social-network',
  jti: '019a8f5c-0000-7000-8000-000000000001',
  permissions: [
    PERMISSIONS.PostCreate,
    PERMISSIONS.PostDelete,
    PERMISSIONS.PostLike,
    PERMISSIONS.PostRead,
    PERMISSIONS.PostUpdate,
  ],
  roles: [ROLE_CODES.User],
  sid: '019a8f5c-0000-7000-8000-000000000002',
  sub: viewerId,
  type: 'access',
  username: 'alice',
};

const auth = { principal: toAuthPrincipal(claims) };

const author: UserSummary = {
  displayName: 'Author',
  id: authorId,
  isFollowing: true,
  isPrivate: false,
  username: 'author',
};

const secondAuthor: UserSummary = {
  displayName: null,
  id: secondAuthorId,
  isFollowing: false,
  isPrivate: true,
  username: 'second',
};

function post(id: string, postAuthorId: string): Post {
  return {
    authorId: postAuthorId,
    createdAt: '2026-12-12T10:00:00.000Z',
    id,
    likeCount: 0,
    likedByMe: false,
    text: `post ${id}`,
    updatedAt: '2026-12-12T10:00:00.000Z',
  };
}

const profile: UserProfile = {
  ...author,
  bio: null,
  birthday: null,
  canViewFollowLists: true,
  canViewPosts: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  followersCount: 0,
  followingCount: 0,
  isSelf: false,
  relationship: 'friend',
};

function createController(): {
  controller: PostsController;
  posts: jest.Mocked<PostsRpcService>;
  users: jest.Mocked<UsersRpcService>;
} {
  const posts = {
    create: jest.fn(),
    delete: jest.fn(),
    feed: jest.fn(),
    get: jest.fn(),
    like: jest.fn(),
    unlike: jest.fn(),
    update: jest.fn(),
    userPosts: jest.fn(),
  } as unknown as jest.Mocked<PostsRpcService>;

  const users = {
    getProfile: jest.fn(),
    summaries: jest.fn(),
  } as unknown as jest.Mocked<UsersRpcService>;

  return { controller: new PostsController(posts, users), posts, users };
}

describe('PostsController', () => {
  it('enriches feed posts and deduplicates author ids', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    posts.feed.mockResolvedValue({
      items: [
        post(firstPostId, authorId),
        post(secondPostId, authorId),
        post(thirdPostId, secondAuthorId),
      ],
      nextCursor: null,
    });
    users.summaries.mockResolvedValue({ items: [author, secondAuthor] });

    const result = await controller.feed(claims, { limit: 20 });

    expect(posts.feed).toHaveBeenCalledWith({ auth, limit: 20 });
    expect(users.summaries).toHaveBeenCalledWith({
      ids: [authorId, secondAuthorId],
      viewerId,
    });
    expect(result.items).toHaveLength(3);
    expect(result.items[0]?.author).toStrictEqual(author);
    expect(result.items[2]?.author).toStrictEqual(secondAuthor);
    expect(postViewSchema.parse(result.items[0])).toStrictEqual(result.items[0]);
  });

  it('returns an empty page without asking for summaries', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    posts.feed.mockResolvedValue({ items: [], nextCursor: null });

    const result = await controller.feed(claims, { limit: 20 });

    expect(users.summaries).not.toHaveBeenCalled();
    expect(result).toStrictEqual({ items: [], nextCursor: null });
  });

  it('enriches a single post after creation', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    const created = post(firstPostId, viewerId);
    posts.create.mockResolvedValue(created);
    users.summaries.mockResolvedValue({ items: [{ ...author, id: viewerId }] });

    const result = await controller.create(claims, { text: 'hello' });

    expect(posts.create).toHaveBeenCalledWith({ auth, text: 'hello' });
    expect(result.author.id).toBe(viewerId);
  });

  it('resolves the profile before loading user posts', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    users.getProfile.mockResolvedValue(profile);
    posts.userPosts.mockResolvedValue({ items: [post(firstPostId, authorId)], nextCursor: 'next' });
    users.summaries.mockResolvedValue({ items: [author] });

    const result = await controller.userPosts(claims, 'author', { cursor: 'start', limit: 10 });

    expect(users.getProfile).toHaveBeenCalledWith({ auth, username: 'author' });
    expect(posts.userPosts).toHaveBeenCalledWith({
      auth,
      cursor: 'start',
      limit: 10,
      userId: authorId,
    });
    expect(result.nextCursor).toBe('next');
    expect(result.items[0]?.author).toStrictEqual(author);
  });

  it('rejects hidden posts with profile.hidden', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    users.getProfile.mockResolvedValue({ ...profile, canViewPosts: false });

    await expect(controller.userPosts(claims, 'author', { limit: 20 })).rejects.toMatchObject({
      response: { code: PROFILE_ERROR_CODES.Hidden },
    });
    expect(posts.userPosts).not.toHaveBeenCalled();
  });

  it('uses the post id for read, like and unlike calls', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    const postId = '019a8f5c-0000-7000-8000-000000000020';
    posts.get.mockResolvedValue(post(postId, authorId));
    posts.like.mockResolvedValue({ likeCount: 1, liked: true });
    posts.unlike.mockResolvedValue({ likeCount: 0, liked: false });
    users.summaries.mockResolvedValue({ items: [author] });

    await controller.get(claims, postId);
    await controller.like(claims, postId);
    await controller.unlike(claims, postId);

    expect(posts.get).toHaveBeenCalledWith({ auth, postId });
    expect(posts.like).toHaveBeenCalledWith({ auth, postId });
    expect(posts.unlike).toHaveBeenCalledWith({ auth, postId });
  });

  it('fails when a summary is missing for an author', async () => {
    expect.hasAssertions();

    const { controller, posts, users } = createController();
    posts.feed.mockResolvedValue({ items: [post(firstPostId, authorId)], nextCursor: null });
    users.summaries.mockResolvedValue({ items: [] });

    await expect(controller.feed(claims, { limit: 20 })).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
