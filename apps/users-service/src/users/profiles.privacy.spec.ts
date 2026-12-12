/* eslint-disable typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import type { FollowsRepository } from './follows.repository';
import { ProfilesService } from './profiles.service';
import type { UserRecord, UsersRepository } from './users.repository';

const now = new Date('2026-12-07T00:00:00.000Z');
const viewerId = '019a8f5c-0000-7000-8000-000000000001';
const userId = '019a8f5c-0000-7000-8000-000000000002';

const user: UserRecord = {
  bio: 'Backend and SRE',
  bioVisibility: 'everyone',
  birthday: new Date('1995-05-20T00:00:00.000Z'),
  birthdayVisibility: 'friends',
  createdAt: now,
  displayName: 'Alice',
  displayNameVisibility: 'everyone',
  email: 'alice@example.com',
  followListsVisibility: 'everyone',
  followersCount: 3,
  followingCount: 5,
  id: userId,
  isPrivate: false,
  passwordHash: 'password-hash',
  updatedAt: now,
  username: 'Alice',
  usernameLower: 'alice',
};

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000003',
    tokenId: '019a8f5c-0000-7000-8000-000000000004',
    userId: viewerId,
  },
};

function createHarness(): {
  follows: jest.Mocked<FollowsRepository>;
  service: ProfilesService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    findById: jest.fn(),
    findByUsernameLower: jest.fn(),
    updatePrivacy: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const follows = {
    relationship: jest.fn(),
    relationships: jest.fn(),
  } as unknown as jest.Mocked<FollowsRepository>;

  return { follows, service: new ProfilesService(users, follows), users };
}

describe('ProfilesService privacy', () => {
  it('hides profile fields for a private non-friend', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({ ...user, isPrivate: true });
    follows.relationship.mockResolvedValue('none');

    const result = await service.getProfile({ auth, username: 'alice' });

    expect(result).toStrictEqual({
      data: {
        bio: null,
        birthday: null,
        canViewFollowLists: false,
        canViewPosts: false,
        createdAt: now.toISOString(),
        displayName: null,
        followersCount: null,
        followingCount: null,
        id: user.id,
        isFollowing: false,
        isPrivate: true,
        isSelf: false,
        relationship: 'none',
        username: user.username,
      },
      ok: true,
    });
  });

  it('shows visible fields to a friend of a private account', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({
      ...user,
      birthdayVisibility: 'friends',
      isPrivate: true,
    });
    follows.relationship.mockResolvedValue('friend');

    const result = await service.getProfile({ auth, username: 'alice' });

    expect(result).toMatchObject({
      data: {
        bio: user.bio,
        birthday: '1995-05-20',
        canViewFollowLists: true,
        canViewPosts: true,
        displayName: user.displayName,
        followersCount: user.followersCount,
        isFollowing: true,
        relationship: 'friend',
      },
      ok: true,
    });
  });

  it('hides a field set to friends from a follower', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({ ...user, bioVisibility: 'friends' });
    follows.relationship.mockResolvedValue('follower');

    const result = await service.getProfile({ auth, username: 'alice' });

    expect(result).toMatchObject({ data: { bio: null }, ok: true });
  });

  it('updates privacy settings and returns the own profile', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    users.updatePrivacy.mockResolvedValue({
      ...user,
      bioVisibility: 'friends',
      isPrivate: true,
    });

    const result = await service.updatePrivacy({
      auth,
      bioVisibility: 'friends',
      isPrivate: true,
    });

    expect(users.updatePrivacy).toHaveBeenCalledWith(userId, {
      bioVisibility: 'friends',
      isPrivate: true,
    });
    expect(result).toMatchObject({
      data: {
        privacy: { bioVisibility: 'friends', isPrivate: true },
        relationship: 'self',
      },
      ok: true,
    });
  });
});
