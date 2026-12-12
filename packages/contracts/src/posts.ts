/* eslint-disable eslint/no-magic-numbers */
import { z } from 'zod';
import {
  authContextSchema,
  type RpcResult,
  rpcResultSchema,
  type SuccessResponse,
  successResponseSchema,
} from './auth.js';
import {
  type ContractMap,
  QUEUES,
  type RpcMessage,
  type ServicePingRequest,
  servicePingRequestSchema,
  type ServicePingResponse,
  servicePingResponseSchemaFor,
  type ServiceReadinessResponse,
  serviceReadinessResponseSchemaFor,
} from './common.js';
import { userSummarySchema } from './profiles.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_POST_TEXT_LENGTH = 500;

/** Nest DI token for the posts-service client. */
export const POSTS_SERVICE = QUEUES.posts;

export const postTextSchema = z.string().trim().min(1).max(MAX_POST_TEXT_LENGTH);

export const postSchema = z.strictObject({
  authorId: z.uuid(),
  createdAt: z.iso.datetime(),
  id: z.uuid(),
  likeCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
  text: z.string().min(1).max(MAX_POST_TEXT_LENGTH),
  updatedAt: z.iso.datetime(),
});

export const postViewSchema = postSchema.extend({
  author: userSummarySchema,
});

export const postPageSchema = z.strictObject({
  items: z.array(postSchema),
  nextCursor: z.string().min(1).nullable(),
});

export const postViewPageSchema = z.strictObject({
  items: z.array(postViewSchema),
  nextCursor: z.string().min(1).nullable(),
});

export const feedQuerySchema = z.strictObject({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const createPostBodySchema = z.strictObject({
  text: postTextSchema,
});

export const createPostRequestSchema = z.strictObject({
  auth: authContextSchema,
  text: postTextSchema,
});

export const updatePostBodySchema = z.strictObject({
  text: postTextSchema,
});

export const updatePostRequestSchema = z.strictObject({
  auth: authContextSchema,
  postId: z.uuid(),
  text: postTextSchema,
});

export const postTargetRequestSchema = z.strictObject({
  auth: authContextSchema,
  postId: z.uuid(),
});

export const feedRequestSchema = z.strictObject({
  auth: authContextSchema,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const userPostsRequestSchema = z.strictObject({
  auth: authContextSchema,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  userId: z.uuid(),
});

export const likeStateSchema = z.strictObject({
  likeCount: z.number().int().nonnegative(),
  liked: z.boolean(),
});

export const likePostRequestSchema = z.strictObject({
  auth: authContextSchema,
  postId: z.uuid(),
});

export const reconcileLikesRequestSchema = z.strictObject({
  auth: authContextSchema,
});

export const reconcileLikesResponseSchema = z.strictObject({
  postsUpdated: z.number().int().nonnegative(),
});

export const POST_EVENT_TYPES = {
  Liked: 'post.liked',
  Unliked: 'post.unliked',
} as const;

export type PostEventType = (typeof POST_EVENT_TYPES)[keyof typeof POST_EVENT_TYPES];

export const postLikeEventSchema = z.strictObject({
  eventId: z.uuid(),
  occurredAt: z.iso.datetime(),
  postId: z.uuid(),
  type: z.enum([POST_EVENT_TYPES.Liked, POST_EVENT_TYPES.Unliked]),
  userId: z.uuid(),
  version: z.literal(1),
});

export type PostLikeEvent = z.infer<typeof postLikeEventSchema>;

export const PostsPatterns = {
  Create: 'posts.create',
  Delete: 'posts.delete',
  Feed: 'posts.feed',
  Get: 'posts.get',
  Like: 'posts.like',
  Ping: 'posts.ping',
  Readiness: 'posts.readiness',
  ReconcileLikeCounts: 'posts.reconcileLikeCounts',
  Unlike: 'posts.unlike',
  Update: 'posts.update',
  UserPosts: 'posts.user.list',
} as const;

export type PostsPattern = (typeof PostsPatterns)[keyof typeof PostsPatterns];

export interface PostsMessages {
  [PostsPatterns.Create]: RpcMessage<CreatePostRequest, RpcResult<Post>>;
  [PostsPatterns.Delete]: RpcMessage<PostTargetRequest, RpcResult<SuccessResponse>>;
  [PostsPatterns.Feed]: RpcMessage<FeedRequest, RpcResult<PostPage>>;
  [PostsPatterns.Get]: RpcMessage<PostTargetRequest, RpcResult<Post>>;
  [PostsPatterns.Like]: RpcMessage<LikePostRequest, RpcResult<LikeState>>;
  [PostsPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [PostsPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
  [PostsPatterns.ReconcileLikeCounts]: RpcMessage<
    ReconcileLikesRequest,
    RpcResult<ReconcileLikesResponse>
  >;
  [PostsPatterns.Unlike]: RpcMessage<LikePostRequest, RpcResult<LikeState>>;
  [PostsPatterns.Update]: RpcMessage<UpdatePostRequest, RpcResult<Post>>;
  [PostsPatterns.UserPosts]: RpcMessage<UserPostsRequest, RpcResult<PostPage>>;
}

export const postsContract = {
  [PostsPatterns.Create]: {
    request: createPostRequestSchema,
    response: rpcResultSchema(postSchema),
  },
  [PostsPatterns.Delete]: {
    request: postTargetRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [PostsPatterns.Feed]: {
    request: feedRequestSchema,
    response: rpcResultSchema(postPageSchema),
  },
  [PostsPatterns.Get]: {
    request: postTargetRequestSchema,
    response: rpcResultSchema(postSchema),
  },
  [PostsPatterns.Like]: {
    request: likePostRequestSchema,
    response: rpcResultSchema(likeStateSchema),
  },
  [PostsPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.posts),
  },
  [PostsPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.posts),
  },
  [PostsPatterns.ReconcileLikeCounts]: {
    request: reconcileLikesRequestSchema,
    response: rpcResultSchema(reconcileLikesResponseSchema),
  },
  [PostsPatterns.Unlike]: {
    request: likePostRequestSchema,
    response: rpcResultSchema(likeStateSchema),
  },
  [PostsPatterns.Update]: {
    request: updatePostRequestSchema,
    response: rpcResultSchema(postSchema),
  },
  [PostsPatterns.UserPosts]: {
    request: userPostsRequestSchema,
    response: rpcResultSchema(postPageSchema),
  },
} as const satisfies ContractMap<PostsMessages>;

export type CreatePostRequest = z.infer<typeof createPostRequestSchema>;
export type UpdatePostRequest = z.infer<typeof updatePostRequestSchema>;
export type PostTargetRequest = z.infer<typeof postTargetRequestSchema>;
export type FeedRequest = z.infer<typeof feedRequestSchema>;
export type FeedQuery = z.infer<typeof feedQuerySchema>;
export type UserPostsRequest = z.infer<typeof userPostsRequestSchema>;
export type LikePostRequest = z.infer<typeof likePostRequestSchema>;
export type ReconcileLikesRequest = z.infer<typeof reconcileLikesRequestSchema>;
export type ReconcileLikesResponse = z.infer<typeof reconcileLikesResponseSchema>;
export type Post = z.infer<typeof postSchema>;
export type PostView = z.infer<typeof postViewSchema>;
export type PostPage = z.infer<typeof postPageSchema>;
export type PostViewPage = z.infer<typeof postViewPageSchema>;
export type LikeState = z.infer<typeof likeStateSchema>;
export type CreatePostBody = z.infer<typeof createPostBodySchema>;
export type UpdatePostBody = z.infer<typeof updatePostBodySchema>;
