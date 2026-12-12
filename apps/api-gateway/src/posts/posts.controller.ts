import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type AccessTokenClaims,
  type CreatePostBody,
  createPostBodySchema,
  type FeedQuery,
  feedQuerySchema,
  type LikeState,
  PERMISSIONS,
  type Post as PostRecord,
  type PostView,
  type PostViewPage,
  PROFILE_ERROR_CODES,
  type SuccessResponse,
  type UpdatePostBody,
  updatePostBodySchema,
  usernameParamSchema,
  type UserSummary,
} from '@social-network/contracts';
import { authContext } from '../auth/auth-context';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/permissions.decorator';
import { uuidParamSchema } from '../common/uuid-param.schema';
import { UsersRpcService } from '../users/users-rpc.service';
import { PostsRpcService } from './posts-rpc.service';

const NO_POSTS = 0;

@Controller()
export class PostsController {
  constructor(
    private readonly posts: PostsRpcService,
    private readonly users: UsersRpcService,
  ) {}

  @Post('posts')
  @RequirePermissions(PERMISSIONS.PostCreate)
  async create(
    @CurrentUser() user: AccessTokenClaims,
    @Body({ schema: createPostBodySchema }) body: CreatePostBody,
  ): Promise<PostView> {
    const post = await this.posts.create({ auth: authContext(user), text: body.text });

    return this.enrichOne(post, user.sub);
  }

  @Get('posts/:id')
  @RequirePermissions(PERMISSIONS.PostRead)
  async get(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<PostView> {
    const post = await this.posts.get({ auth: authContext(user), postId: id });

    return this.enrichOne(post, user.sub);
  }

  @Patch('posts/:id')
  @RequirePermissions(PERMISSIONS.PostUpdate)
  async update(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', { schema: uuidParamSchema }) id: string,
    @Body({ schema: updatePostBodySchema }) body: UpdatePostBody,
  ): Promise<PostView> {
    const post = await this.posts.update({
      auth: authContext(user),
      postId: id,
      text: body.text,
    });

    return this.enrichOne(post, user.sub);
  }

  @Delete('posts/:id')
  @RequirePermissions(PERMISSIONS.PostDelete)
  delete(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<SuccessResponse> {
    return this.posts.delete({ auth: authContext(user), postId: id });
  }

  @Get('feed')
  @RequirePermissions(PERMISSIONS.PostRead)
  async feed(
    @CurrentUser() user: AccessTokenClaims,
    @Query({ schema: feedQuerySchema }) query: FeedQuery,
  ): Promise<PostViewPage> {
    const page = await this.posts.feed({ ...query, auth: authContext(user) });

    return {
      items: await this.enrich(page.items, user.sub),
      nextCursor: page.nextCursor,
    };
  }

  @Post('posts/:id/like')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PostLike)
  like(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<LikeState> {
    return this.posts.like({ auth: authContext(user), postId: id });
  }

  @Delete('posts/:id/like')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.PostLike)
  unlike(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', { schema: uuidParamSchema }) id: string,
  ): Promise<LikeState> {
    return this.posts.unlike({ auth: authContext(user), postId: id });
  }

  @Get('users/:username/posts')
  @RequirePermissions(PERMISSIONS.PostRead)
  async userPosts(
    @CurrentUser() user: AccessTokenClaims,
    @Param('username', { schema: usernameParamSchema }) username: string,
    @Query({ schema: feedQuerySchema }) query: FeedQuery,
  ): Promise<PostViewPage> {
    const auth = authContext(user);
    const profile = await this.users.getProfile({ auth, username });

    if (!profile.canViewPosts) {
      throw new ForbiddenException({
        code: PROFILE_ERROR_CODES.Hidden,
        message: 'Posts are hidden for this profile',
      });
    }

    const page = await this.posts.userPosts({
      ...query,
      auth,
      userId: profile.id,
    });

    return {
      items: await this.enrich(page.items, user.sub),
      nextCursor: page.nextCursor,
    };
  }

  private async enrichOne(post: PostRecord, viewerId: string): Promise<PostView> {
    const [view] = await this.enrich([post], viewerId);

    return view;
  }

  private async enrich(posts: PostRecord[], viewerId: string): Promise<PostView[]> {
    if (posts.length === NO_POSTS) {
      return [];
    }

    const authorIds = [...new Set(posts.map((post) => post.authorId))];
    const { items } = await this.users.summaries({ ids: authorIds, viewerId });
    const authors = new Map(items.map((summary) => [summary.id, summary]));

    return posts.map((post) => ({
      ...post,
      author: this.authorOf(authors, post.authorId),
    }));
  }

  private authorOf(authors: Map<string, UserSummary>, authorId: string): UserSummary {
    const author = authors.get(authorId);

    if (author === undefined) {
      throw new InternalServerErrorException({
        code: 'internal_error',
        message: `Author ${authorId} is missing from users.summaries`,
      });
    }

    return author;
  }
}
