/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import {
  AUTH_ERROR_CODES,
  type GetProfileRequest,
  type ListFollowersRequest,
  type OwnProfile,
  type OwnProfileRequest,
  PROFILE_ERROR_CODES,
  type RpcFailure,
  type RpcResult,
  type SearchUsersRequest,
  type UpdatePrivacyRequest,
  type UpdateProfileRequest,
  USER_ERROR_CODES,
  type UserProfile,
  type UsersPage,
} from '@social-network/contracts';
import { FollowsRepository } from './follows.repository';
import { canViewFollowLists, viewerFollowsTarget } from './profile-visibility';
import {
  type PrivacyInput,
  type ProfileInput,
  type UserPage,
  UsersRepository,
} from './users.repository';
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

    const relationship = await this.follows.relationship(viewerId, user.id);

    return {
      data: toUserProfile(user, {
        isFollowing: viewerFollowsTarget(relationship),
        relationship,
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

  async updatePrivacy(input: UpdatePrivacyRequest): Promise<RpcResult<OwnProfile>> {
    const user = await this.users.findById(input.auth.principal.userId);

    if (user === null) {
      return failure(AUTH_ERROR_CODES.InvalidToken, 'User is not available');
    }

    const data: PrivacyInput = {};

    if (input.bioVisibility !== undefined) {
      data.bioVisibility = input.bioVisibility;
    }

    if (input.birthdayVisibility !== undefined) {
      data.birthdayVisibility = input.birthdayVisibility;
    }

    if (input.displayNameVisibility !== undefined) {
      data.displayNameVisibility = input.displayNameVisibility;
    }

    if (input.followListsVisibility !== undefined) {
      data.followListsVisibility = input.followListsVisibility;
    }

    if (input.isPrivate !== undefined) {
      data.isPrivate = input.isPrivate;
    }

    const updated = await this.users.updatePrivacy(user.id, data);

    return { data: toOwnProfile(updated), ok: true };
  }

  async search(input: SearchUsersRequest): Promise<RpcResult<UsersPage>> {
    const viewerId = input.auth.principal.userId;
    const page = await this.users.search(input.q, viewerId, input.limit, input.cursor);

    return { data: await this.toUsersPage(page, viewerId), ok: true };
  }

  async followers(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    const viewerId = input.auth.principal.userId;
    const user = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (user === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const relationship = await this.follows.relationship(viewerId, user.id);

    if (!canViewFollowLists(user, relationship)) {
      return failure(PROFILE_ERROR_CODES.Hidden, 'Follow lists are hidden');
    }

    const page = await this.users.listFollowers(user.id, viewerId, input.limit, input.cursor);

    return { data: await this.toUsersPage(page, viewerId), ok: true };
  }

  async following(input: ListFollowersRequest): Promise<RpcResult<UsersPage>> {
    const viewerId = input.auth.principal.userId;
    const user = await this.users.findByUsernameLower(input.username.toLowerCase());

    if (user === null) {
      return failure(USER_ERROR_CODES.NotFound, 'User is not found');
    }

    const relationship = await this.follows.relationship(viewerId, user.id);

    if (!canViewFollowLists(user, relationship)) {
      return failure(PROFILE_ERROR_CODES.Hidden, 'Follow lists are hidden');
    }

    const page = await this.users.listFollowing(user.id, viewerId, input.limit, input.cursor);

    return { data: await this.toUsersPage(page, viewerId), ok: true };
  }

  private async toUsersPage(page: UserPage, viewerId: string): Promise<UsersPage> {
    const relationships = await this.follows.relationships(
      viewerId,
      page.items.map((item) => item.user.id),
    );

    return {
      items: page.items.map((item) => {
        const relationship = relationships.get(item.user.id) ?? 'none';

        return toUserSummary(item.user, {
          isFollowing: viewerFollowsTarget(relationship),
          relationship,
        });
      }),
      nextCursor: page.nextCursor,
    };
  }
}
