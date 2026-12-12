import type { Audience, ProfileRelationship } from '@social-network/contracts';

export interface ProfilePrivacy {
  bioVisibility: Audience;
  birthdayVisibility: Audience;
  displayNameVisibility: Audience;
  followListsVisibility: Audience;
  isPrivate: boolean;
}

export function resolveRelationship(
  viewerFollows: boolean,
  targetFollowsViewer: boolean,
): ProfileRelationship {
  if (viewerFollows && targetFollowsViewer) {
    return 'friend';
  }

  if (viewerFollows) {
    return 'follower';
  }

  if (targetFollowsViewer) {
    return 'following';
  }

  return 'none';
}

export function viewerFollowsTarget(relationship: ProfileRelationship): boolean {
  return relationship === 'friend' || relationship === 'follower';
}

export function canViewAudience(audience: Audience, relationship: ProfileRelationship): boolean {
  if (relationship === 'self') {
    return true;
  }

  if (audience === 'everyone') {
    return true;
  }

  if (audience === 'friends') {
    return relationship === 'friend';
  }

  return false;
}

export function isProfileContentVisible(
  isPrivate: boolean,
  relationship: ProfileRelationship,
): boolean {
  return !isPrivate || relationship === 'self' || relationship === 'friend';
}

export function canViewDisplayName(
  privacy: ProfilePrivacy,
  relationship: ProfileRelationship,
): boolean {
  return (
    isProfileContentVisible(privacy.isPrivate, relationship) &&
    canViewAudience(privacy.displayNameVisibility, relationship)
  );
}

export function canViewBio(privacy: ProfilePrivacy, relationship: ProfileRelationship): boolean {
  return (
    isProfileContentVisible(privacy.isPrivate, relationship) &&
    canViewAudience(privacy.bioVisibility, relationship)
  );
}

export function canViewBirthday(
  privacy: ProfilePrivacy,
  relationship: ProfileRelationship,
): boolean {
  return (
    isProfileContentVisible(privacy.isPrivate, relationship) &&
    canViewAudience(privacy.birthdayVisibility, relationship)
  );
}

export function canViewFollowLists(
  privacy: ProfilePrivacy,
  relationship: ProfileRelationship,
): boolean {
  return (
    isProfileContentVisible(privacy.isPrivate, relationship) &&
    canViewAudience(privacy.followListsVisibility, relationship)
  );
}

export function canViewPosts(isPrivate: boolean, relationship: ProfileRelationship): boolean {
  return isProfileContentVisible(isPrivate, relationship);
}
