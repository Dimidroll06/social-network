import { Injectable } from '@nestjs/common';
import {
  type CanViewContentRequest,
  type CanViewContentResponse,
  type FeedSourcesRequest,
  type FeedSourcesResponse,
  type RpcFailure,
  type RpcResult,
  USER_ERROR_CODES,
  type UserSummariesRequest,
  type UserSummariesResponse,
} from '@social-network/contracts';
import { FollowsRepository } from './follows.repository';
import { canViewPosts, viewerFollowsTarget } from './profile-visibility';
import { UsersRepository } from './users.repository';
import { toUserSummary } from './users.mapper';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

@Injectable()
export class RelationshipsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly follows: FollowsRepository,
  ) {}

  async summaries(input: UserSummariesRequest): Promise<RpcResult<UserSummariesResponse>> {
    const ids = [...new Set(input.ids)];
    const [users, relationships] = await Promise.all([
      this.users.findByIds(ids),
      this.follows.relationships(input.viewerId, ids),
    ]);
    const userById = new Map(users.map((user) => [user.id, user]));
    const items = input.ids.flatMap((id) => {
      const user = userById.get(id);

      if (user === undefined) {
        return [];
      }

      const relationship = relationships.get(id) ?? 'none';

      return [
        toUserSummary(user, {
          isFollowing: viewerFollowsTarget(relationship),
          relationship,
        }),
      ];
    });

    return { data: { items }, ok: true };
  }

  async feedSources(input: FeedSourcesRequest): Promise<RpcResult<FeedSourcesResponse>> {
    const userIds = await this.follows.feedSources(input.viewerId);

    return { data: { userIds }, ok: true };
  }

  async canViewContent(input: CanViewContentRequest): Promise<RpcResult<CanViewContentResponse>> {
    const target = await this.users.findById(input.targetId);

    if (target === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const relationship = await this.follows.relationship(input.viewerId, target.id);

    return {
      data: {
        allowed: canViewPosts(target.isPrivate, relationship),
        relationship,
      },
      ok: true,
    };
  }
}
