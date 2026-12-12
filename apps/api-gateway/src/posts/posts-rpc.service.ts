import { Inject, Injectable } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  type CreatePostRequest,
  type FeedRequest,
  type LikePostRequest,
  type LikeState,
  type Post,
  type PostPage,
  POSTS_SERVICE,
  PostsPatterns,
  type PostTargetRequest,
  QUEUES,
  type SuccessResponse,
  type UpdatePostRequest,
  type UserPostsRequest,
} from '@social-network/contracts';
import { ResilientRpcClient } from '@social-network/rpc';
import { callRpc } from '../common/rpc-call';

const RPC_TIMEOUT_MS = 5000;

@Injectable()
export class PostsRpcService {
  private readonly rpc: ResilientRpcClient;

  constructor(@Inject(POSTS_SERVICE) client: ClientProxy) {
    this.rpc = new ResilientRpcClient(client, {
      serviceName: QUEUES.posts,
      timeoutMs: RPC_TIMEOUT_MS,
    });
  }

  create(input: CreatePostRequest): Promise<Post> {
    return callRpc<Post>(this.rpc, QUEUES.posts, PostsPatterns.Create, input);
  }

  get(input: PostTargetRequest): Promise<Post> {
    return callRpc<Post>(this.rpc, QUEUES.posts, PostsPatterns.Get, input);
  }

  update(input: UpdatePostRequest): Promise<Post> {
    return callRpc<Post>(this.rpc, QUEUES.posts, PostsPatterns.Update, input);
  }

  delete(input: PostTargetRequest): Promise<SuccessResponse> {
    return callRpc<SuccessResponse>(this.rpc, QUEUES.posts, PostsPatterns.Delete, input);
  }

  feed(input: FeedRequest): Promise<PostPage> {
    return callRpc<PostPage>(this.rpc, QUEUES.posts, PostsPatterns.Feed, input);
  }

  userPosts(input: UserPostsRequest): Promise<PostPage> {
    return callRpc<PostPage>(this.rpc, QUEUES.posts, PostsPatterns.UserPosts, input);
  }

  like(input: LikePostRequest): Promise<LikeState> {
    return callRpc<LikeState>(this.rpc, QUEUES.posts, PostsPatterns.Like, input);
  }

  unlike(input: LikePostRequest): Promise<LikeState> {
    return callRpc<LikeState>(this.rpc, QUEUES.posts, PostsPatterns.Unlike, input);
  }
}
