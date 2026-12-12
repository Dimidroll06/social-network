/* eslint-disable eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import type {
  OwnProfile,
  ProfileRelationship,
  PublicUser,
  UserIdentity,
  UserProfile,
  UserSummary,
} from '@social-network/contracts';
import {
  canViewBio,
  canViewBirthday,
  canViewDisplayName,
  canViewFollowLists,
  canViewPosts,
} from './profile-visibility';
import type { UserRecord } from './users.repository';

export interface ProfileState {
  isFollowing: boolean;
  relationship: ProfileRelationship;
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

export function toUserSummary(user: UserRecord, state: ProfileState): UserSummary {
  return {
    displayName: canViewDisplayName(user, state.relationship) ? user.displayName : null,
    id: user.id,
    isFollowing: state.isFollowing,
    isPrivate: user.isPrivate,
    username: user.username,
  };
}

export function toUserProfile(user: UserRecord, state: ProfileState): UserProfile {
  const canSeeFollowLists = canViewFollowLists(user, state.relationship);

  return {
    ...toUserSummary(user, state),
    bio: canViewBio(user, state.relationship) ? user.bio : null,
    birthday:
      canViewBirthday(user, state.relationship) && user.birthday !== null
        ? user.birthday.toISOString().slice(0, 10)
        : null,
    canViewFollowLists: canSeeFollowLists,
    canViewPosts: canViewPosts(user.isPrivate, state.relationship),
    createdAt: user.createdAt.toISOString(),
    followersCount: canSeeFollowLists ? user.followersCount : null,
    followingCount: canSeeFollowLists ? user.followingCount : null,
    isSelf: state.relationship === 'self',
    relationship: state.relationship,
  };
}

export function toOwnProfile(user: UserRecord): OwnProfile {
  return {
    ...toUserProfile(user, { isFollowing: false, relationship: 'self' }),
    email: user.email,
    privacy: {
      bioVisibility: user.bioVisibility,
      birthdayVisibility: user.birthdayVisibility,
      displayNameVisibility: user.displayNameVisibility,
      followListsVisibility: user.followListsVisibility,
      isPrivate: user.isPrivate,
    },
  };
}
