import {
  canViewAudience,
  canViewBio,
  canViewDisplayName,
  canViewFollowLists,
  canViewPosts,
  resolveRelationship,
  viewerFollowsTarget,
} from './profile-visibility';

const privacy = {
  bioVisibility: 'everyone',
  birthdayVisibility: 'friends',
  displayNameVisibility: 'everyone',
  followListsVisibility: 'everyone',
  isPrivate: false,
} as const;

describe('profile visibility', () => {
  describe('resolveRelationship', () => {
    it.each([
      [true, true, 'friend'],
      [true, false, 'follower'],
      [false, true, 'following'],
      [false, false, 'none'],
    ] as const)(
      'maps viewerFollows=%s targetFollowsViewer=%s to %s',
      (viewerFollows, targetFollowsViewer, expected) => {
        expect.hasAssertions();

        expect(resolveRelationship(viewerFollows, targetFollowsViewer)).toBe(expected);
      },
    );

    it('maps only friend and follower to viewer-follows-target', () => {
      expect.hasAssertions();

      expect(viewerFollowsTarget('friend')).toBe(true);
      expect(viewerFollowsTarget('follower')).toBe(true);
      expect(viewerFollowsTarget('following')).toBe(false);
      expect(viewerFollowsTarget('none')).toBe(false);
      expect(viewerFollowsTarget('self')).toBe(false);
    });
  });

  describe('canViewAudience', () => {
    it.each([
      ['everyone', 'none', true],
      ['everyone', 'following', true],
      ['friends', 'friend', true],
      ['friends', 'self', true],
      ['friends', 'follower', false],
      ['friends', 'none', false],
      ['nobody', 'friend', false],
      ['nobody', 'self', true],
    ] as const)('audience=%s relationship=%s is %s', (audience, relationship, expected) => {
      expect.hasAssertions();

      expect(canViewAudience(audience, relationship)).toBe(expected);
    });
  });

  describe('field visibility', () => {
    it('hides friend-only fields from non-friends', () => {
      expect.hasAssertions();

      expect(canViewBio(privacy, 'follower')).toBe(true);
      expect(canViewBio({ ...privacy, bioVisibility: 'friends' }, 'follower')).toBe(false);
      expect(canViewBio({ ...privacy, bioVisibility: 'friends' }, 'friend')).toBe(true);
      expect(canViewBio({ ...privacy, bioVisibility: 'nobody' }, 'friend')).toBe(false);
    });

    it('applies the private gate before field visibility', () => {
      expect.hasAssertions();

      const privateProfile = { ...privacy, isPrivate: true };

      expect(canViewDisplayName(privateProfile, 'none')).toBe(false);
      expect(canViewBio(privateProfile, 'following')).toBe(false);
      expect(canViewFollowLists(privateProfile, 'follower')).toBe(false);
      expect(canViewDisplayName(privateProfile, 'friend')).toBe(true);
      expect(canViewBio(privateProfile, 'self')).toBe(true);
    });

    it('decides post visibility from privacy and relationship', () => {
      expect.hasAssertions();

      expect([
        canViewPosts(false, 'none'),
        canViewPosts(true, 'none'),
        canViewPosts(true, 'follower'),
        canViewPosts(true, 'following'),
        canViewPosts(true, 'friend'),
        canViewPosts(true, 'self'),
      ]).toStrictEqual([true, false, false, false, true, true]);
    });
  });
});
