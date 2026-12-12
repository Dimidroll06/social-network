/* eslint-disable unicorn/no-null */
import {
  createPostRequestSchema,
  likePostRequestSchema,
  POST_EVENT_TYPES,
  postLikeEventSchema,
  postPageSchema,
  postSchema,
  postsContract,
  PostsPatterns,
  postViewSchema,
} from './index.js';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const timestamp = '2026-12-12T00:00:00.000Z';

const auth = {
  principal: {
    permissions: ['post:read', 'post:create'],
    roles: ['user'],
    sessionId: '019a8f5c-0000-7000-8000-000000000002',
    tokenId: '019a8f5c-0000-7000-8000-000000000003',
    userId,
  },
};

const post = {
  authorId: userId,
  createdAt: timestamp,
  id: postId,
  likeCount: 2,
  likedByMe: false,
  text: 'Hello feed',
  updatedAt: timestamp,
};

describe('post schemas', () => {
  it('accepts a valid post and rejects a blank text', () => {
    expect.hasAssertions();

    expect(postSchema.parse(post)).toStrictEqual(post);
    expect(createPostRequestSchema.safeParse({ auth, text: '   ' }).success).toBe(false);
  });

  it('parses a feed page with a null cursor', () => {
    expect.hasAssertions();

    expect(postPageSchema.parse({ items: [post], nextCursor: null })).toStrictEqual({
      items: [post],
      nextCursor: null,
    });
  });

  it('parses a post view with an author summary', () => {
    expect.hasAssertions();

    const view = {
      ...post,
      author: {
        displayName: 'Alice',
        id: userId,
        isFollowing: false,
        isPrivate: false,
        username: 'alice',
      },
    };

    expect(postViewSchema.parse(view)).toStrictEqual(view);
  });

  it('requires a post id for likes', () => {
    expect.hasAssertions();

    expect(likePostRequestSchema.safeParse({ auth }).success).toBe(false);
  });

  it('parses like events and rejects an unknown type', () => {
    expect.hasAssertions();

    const event = {
      eventId: '019a8f5c-0000-7000-8000-000000000020',
      occurredAt: timestamp,
      postId,
      type: POST_EVENT_TYPES.Liked,
      userId,
      version: 1,
    };

    expect(postLikeEventSchema.parse(event)).toStrictEqual(event);
    expect(postLikeEventSchema.safeParse({ ...event, type: 'post.edited' }).success).toBe(false);
  });

  it('parses a posts RPC failure', () => {
    expect.hasAssertions();

    expect(
      postsContract[PostsPatterns.Get].response.parse({
        error: { code: 'posts.not_found', message: 'Post is not found' },
        ok: false,
      }),
    ).toStrictEqual({
      error: { code: 'posts.not_found', message: 'Post is not found' },
      ok: false,
    });
  });
});
