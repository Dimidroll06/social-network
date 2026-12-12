import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import {
  type CreatePostRequest,
  type FeedRequest,
  type LikePostRequest,
  type LikeState,
  type Post,
  type PostPage,
  PostsPatterns,
  type PostTargetRequest,
  type ReconcileLikesRequest,
  type ReconcileLikesResponse,
  type RpcResult,
  type SuccessResponse,
  type UpdatePostRequest,
  type UserPostsRequest,
} from '@social-network/contracts';
import { PostsService } from './posts.service';

@Controller()
export class PostsActionsController {
  constructor(private readonly posts: PostsService) {}

  @MessagePattern(PostsPatterns.Create)
  create(input: CreatePostRequest): Promise<RpcResult<Post>> {
    return this.posts.create(input);
  }

  @MessagePattern(PostsPatterns.Get)
  get(input: PostTargetRequest): Promise<RpcResult<Post>> {
    return this.posts.get(input);
  }

  @MessagePattern(PostsPatterns.Update)
  update(input: UpdatePostRequest): Promise<RpcResult<Post>> {
    return this.posts.update(input);
  }

  @MessagePattern(PostsPatterns.Delete)
  delete(input: PostTargetRequest): Promise<RpcResult<SuccessResponse>> {
    return this.posts.delete(input);
  }

  @MessagePattern(PostsPatterns.Feed)
  feed(input: FeedRequest): Promise<RpcResult<PostPage>> {
    return this.posts.feed(input);
  }

  @MessagePattern(PostsPatterns.UserPosts)
  userPosts(input: UserPostsRequest): Promise<RpcResult<PostPage>> {
    return this.posts.userPosts(input);
  }

  @MessagePattern(PostsPatterns.Like)
  like(input: LikePostRequest): Promise<RpcResult<LikeState>> {
    return this.posts.like(input);
  }

  @MessagePattern(PostsPatterns.Unlike)
  unlike(input: LikePostRequest): Promise<RpcResult<LikeState>> {
    return this.posts.unlike(input);
  }

  @MessagePattern(PostsPatterns.ReconcileLikeCounts)
  reconcileLikeCounts(input: ReconcileLikesRequest): Promise<RpcResult<ReconcileLikesResponse>> {
    return this.posts.reconcileLikeCounts(input);
  }
}
