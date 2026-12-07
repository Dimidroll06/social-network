/* eslint-disable eslint/prefer-destructuring */
import { Injectable } from '@nestjs/common';
import {
  type FollowState,
  type FollowUserRequest,
  type RpcFailure,
  type RpcResult,
  USER_ERROR_CODES,
} from '@social-network/contracts';
import { FollowsRepository } from './follows.repository';
import { UsersRepository } from './users.repository';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

@Injectable()
export class FollowsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly follows: FollowsRepository,
  ) {}

  async follow(input: FollowUserRequest): Promise<RpcResult<FollowState>> {
    const userId = input.auth.principal.userId;
    const target = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (target === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    if (target.id === userId) {
      return failure(USER_ERROR_CODES.FollowSelf, 'You cannot follow yourself');
    }

    return { data: await this.follows.follow(userId, target.id), ok: true };
  }

  async unfollow(input: FollowUserRequest): Promise<RpcResult<FollowState>> {
    const userId = input.auth.principal.userId;
    const target = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (target === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    if (target.id === userId) {
      return failure(USER_ERROR_CODES.FollowSelf, 'You cannot unfollow yourself');
    }

    return { data: await this.follows.unfollow(userId, target.id), ok: true };
  }
}
