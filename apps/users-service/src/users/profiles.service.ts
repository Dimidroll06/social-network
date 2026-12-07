/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  type GetProfileRequest,
  type ListFollowersRequest,
  type OwnProfile,
  type OwnProfileRequest,
  type RpcFailure,
  type RpcResult,
  type SearchUsersRequest,
  type UpdateProfileRequest,
  USER_ERROR_CODES,
  type UserProfile,
  type UsersPage,
} from '@social-network/contracts';
import { type ProfileInput, type UserPage, UsersRepository } from './users.repository';
import { FollowsRepository } from './follows.repository';
import { toOwnProfile, toUserProfile, toUserSummary } from './users.mapper';

function failure(code: RpcFailure['error']['code'], message: string): RpcFailure {
  return {
    error: { code, message },
    ok: false,
  };
}

function normalizeNullable(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed.length === 0 ? null : trimmed;
}

function toUsersPage(page: UserPage): UsersPage {
  return {
    items: page.items.map((item) => toUserSummary(item.user, item.isFollowing)),
    nextCursor: page.nextCursor,
  };
}

@Injectable()
export class ProfilesService {
  constructor(
    private readonly users: UsersRepository,
    private readonly follows: FollowsRepository,
  ) {}

  async getProfile(input: GetProfileRequest): Promise<RpcResult<UserProfile>> {
    const viewerId = input.auth.principal.userId;
    const user = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (user === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const isSelf = user.id === viewerId;

    return {
      data: toUserProfile(user, {
        isFollowing: isSelf ? false : await this.follows.isFollowing(viewerId, user.id),
        isSelf,
      }),
      ok: true,
    };
  }

  async me(input: OwnProfileRequest): Promise<RpcResult<OwnProfile>> {
    const user = await this.users.findById(input.auth.principal.userId);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'User is not available');
    }

    return { data: toOwnProfile(user), ok: true };
  }

  async update(input: UpdateProfileRequest): Promise<RpcResult<OwnProfile>> {
    const user = await this.users.findById(input.auth.principal.userId);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'User is not available');
    }

    const data: ProfileInput = {};

    if (input.bio !== undefined) {
      data.bio = normalizeNullable(input.bio);
    }

    if (input.displayName !== undefined) {
      data.displayName = normalizeNullable(input.displayName);
    }

    if (input.birthday !== undefined) {
      data.birthday = input.birthday === null ? null : new Date(`${input.birthday}T00:00:00.000Z`);
    }

    const updated = await this.users.updateProfile(user.id, data);

    return { data: toOwnProfile(updated), ok: true };
  }

  async search(input: SearchUsersRequest): Promise<RpcResult<UsersPage>> {
    const page = await this.users.search(
      input.q,
      input.auth.principal.userId,
      input.limit,
      input.cursor,
    );

    return { data: toUsersPage(page), ok: true };
  }

  async followers(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    const user = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (user === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const page = await this.users.listFollowers(
      user.id,
      input.auth.principal.userId,
      input.limit,
      input.cursor,
    );

    return { data: toUsersPage(page), ok: true };
  }

  async following(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    const user = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (user === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const page = await this.users.listFollowing(
      user.id,
      input.auth.principal.userId,
      input.limit,
      input.cursor,
    );

    return { data: toUsersPage(page), ok: true };
  }
}
