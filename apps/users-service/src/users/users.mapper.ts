/* eslint-disable eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import type {
  OwnProfile,
  PublicUser,
  UserIdentity,
  UserProfile,
  UserSummary,
} from '@social-network/contracts';
import type { UserRecord } from './users.repository';

export interface ProfileState {
  isFollowing: boolean;
  isSelf: boolean;
}

export function toUserIdentity(user: UserRecord): UserIdentity {
  return {
    email: user.email,
    id: user.id,
    username: user.username,
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    ...toUserIdentity(user),
    createdAt: user.createdAt.toISOString(),
  };
}

export function toUserSummary(user: UserRecord, isFollowing: boolean): UserSummary {
  return {
    displayName: user.displayName,
    id: user.id,
    isFollowing,
    username: user.username,
  };
}

export function toUserProfile(user: UserRecord, state: ProfileState): UserProfile {
  return {
    ...toUserSummary(user, state.isFollowing),
    bio: user.bio,
    birthday: user.birthday === null ? null : user.birthday.toISOString().slice(0, 10),
    createdAt: user.createdAt.toISOString(),
    followersCount: user.followersCount,
    followingCount: user.followingCount,
    isSelf: state.isSelf,
  };
}

export function toOwnProfile(user: UserRecord): OwnProfile {
  return {
    ...toUserProfile(user, { isFollowing: false, isSelf: true }),
    email: user.email,
  };
}
