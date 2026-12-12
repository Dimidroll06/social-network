/* eslint-disable eslint/max-statements, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  type AuthContext,
  type CreatePostRequest,
  type FeedRequest,
  type LikePostRequest,
  type LikeState,
  PERMISSIONS,
  type Post,
  POST_ERROR_CODES,
  type PostPage,
  type PostTargetRequest,
  PROFILE_ERROR_CODES,
  type ReconcileLikesRequest,
  type ReconcileLikesResponse,
  type RpcFailure,
  type RpcResult,
  type SuccessResponse,
  type UpdatePostRequest,
  type UserPostsRequest,
} from '@social-network/contracts';
import { AuthRpcClient } from './auth-rpc.client';
import {
  type PostPage as PostPageRecord,
  PostsRepository,
  type PostViewRecord,
} from './posts.repository';
import { UsersRpcClient } from './users-rpc.client';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

function toPost(record: PostViewRecord): Post {
  return {
    authorId: record.userId,
    createdAt: record.createdAt.toISOString(),
    id: record.id,
    likeCount: record.likeCount,
    likedByMe: record.likedByMe,
    text: record.text,
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toPostPage(page: PostPageRecord): PostPage {
  return {
    items: page.items.map((item) => toPost(item)),
    nextCursor: page.nextCursor,
  };
}

@Injectable()
export class PostsService {
  constructor(
    private readonly posts: PostsRepository,
    private readonly auth: AuthRpcClient,
    private readonly users: UsersRpcClient,
  ) {}

  async create(input: CreatePostRequest): Promise<RpcResult<Post>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostCreate);

    if (denied !== null) {
      return denied;
    }

    const post = await this.posts.create(input.auth.principal.userId, input.text);

    return { data: toPost({ ...post, likedByMe: false }), ok: true };
  }

  async get(input: PostTargetRequest): Promise<RpcResult<Post>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostRead);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;
    const post = await this.posts.findById(input.postId, viewerId);

    if (post === null) {
      return failure(POST_ERROR_CODES.NotFound, 'Post is not found');
    }

    if (!(await this.users.canViewContent(viewerId, post.userId))) {
      return failure(PROFILE_ERROR_CODES.Hidden, 'Profile content is hidden');
    }

    return { data: toPost(post), ok: true };
  }

  async update(input: UpdatePostRequest): Promise<RpcResult<Post>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostUpdate);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;
    const post = await this.posts.findById(input.postId, viewerId);

    if (post === null) {
      return failure(POST_ERROR_CODES.NotFound, 'Post is not found');
    }

    if (post.userId !== viewerId) {
      return failure(POST_ERROR_CODES.Forbidden, 'Only the author can update this post');
    }

    const updated = await this.posts.update(input.postId, input.text, viewerId);

    return { data: toPost(updated), ok: true };
  }

  async delete(input: PostTargetRequest): Promise<RpcResult<SuccessResponse>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostDelete);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;
    const post = await this.posts.findById(input.postId, viewerId);

    if (post === null) {
      return failure(POST_ERROR_CODES.NotFound, 'Post is not found');
    }

    if (post.userId !== viewerId) {
      return failure(POST_ERROR_CODES.Forbidden, 'Only the author can delete this post');
    }

    await this.posts.delete(input.postId);

    return { data: { success: true }, ok: true };
  }

  async feed(input: FeedRequest): Promise<RpcResult<PostPage>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostRead);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;
    const sources = await this.users.feedSources(viewerId);
    const authorIds = [...new Set([viewerId, ...sources])];
    const page = await this.posts.feed(authorIds, viewerId, input.limit, input.cursor);

    return { data: toPostPage(page), ok: true };
  }

  async userPosts(input: UserPostsRequest): Promise<RpcResult<PostPage>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostRead);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;

    if (!(await this.users.canViewContent(viewerId, input.userId))) {
      return failure(PROFILE_ERROR_CODES.Hidden, 'Profile content is hidden');
    }

    const page = await this.posts.listByUser(input.userId, viewerId, input.limit, input.cursor);

    return { data: toPostPage(page), ok: true };
  }

  like(input: LikePostRequest): Promise<RpcResult<LikeState>> {
    return this.setLike(input, true);
  }

  unlike(input: LikePostRequest): Promise<RpcResult<LikeState>> {
    return this.setLike(input, false);
  }

  async reconcileLikeCounts(
    input: ReconcileLikesRequest,
  ): Promise<RpcResult<ReconcileLikesResponse>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.AdminManage);

    if (denied !== null) {
      return denied;
    }

    const postsUpdated = await this.posts.reconcileLikeCounts();

    return { data: { postsUpdated }, ok: true };
  }

  private async setLike(input: LikePostRequest, liked: boolean): Promise<RpcResult<LikeState>> {
    const denied = await this.ensurePermission(input.auth, PERMISSIONS.PostLike);

    if (denied !== null) {
      return denied;
    }

    const viewerId = input.auth.principal.userId;
    const post = await this.posts.findById(input.postId, viewerId);

    if (post === null) {
      return failure(POST_ERROR_CODES.NotFound, 'Post is not found');
    }

    if (!(await this.users.canViewContent(viewerId, post.userId))) {
      return failure(PROFILE_ERROR_CODES.Hidden, 'Profile content is hidden');
    }

    const state = liked
      ? await this.posts.like(viewerId, input.postId)
      : await this.posts.unlike(viewerId, input.postId);

    return { data: state, ok: true };
  }

  private async ensurePermission(
    auth: AuthContext,
    permission: string,
  ): Promise<RpcFailure | null> {
    if (auth.principal.permissions.includes(permission)) {
      return null;
    }

    const allowed = await this.auth.checkPermission(auth.principal.userId, permission);

    return allowed ? null : failure(AUTH_ERROR_CODES.PermissionDenied, 'Permission is denied');
  }
}
