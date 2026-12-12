/* eslint-disable eslint/id-length, eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import type { FollowsRepository } from './follows.repository';
import { ProfilesService } from './profiles.service';
import type { UserPage, UserRecord, UsersRepository } from './users.repository';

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

function page(items: UserPage['items'], nextCursor: string | null = null): UserPage {
  return { items, nextCursor };
}

function createHarness(): {
  follows: jest.Mocked<FollowsRepository>;
  service: ProfilesService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    findById: jest.fn(),
    findByUsernameLower: jest.fn(),
    listFollowers: jest.fn(),
    listFollowing: jest.fn(),
    search: jest.fn(),
    updatePrivacy: jest.fn(),
    updateProfile: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const follows = {
    relationship: jest.fn(),
    relationships: jest.fn(),
  } as unknown as jest.Mocked<FollowsRepository>;

  return { follows, service: new ProfilesService(users, follows), users };
}

describe('ProfilesService', () => {
  it('returns a public profile with the viewer relationship', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(user);
    follows.relationship.mockResolvedValue('follower');

    const result = await service.getProfile({ auth, username: 'ALICE' });

    expect(users.findByUsernameLower).toHaveBeenCalledWith('alice');
    expect(follows.relationship).toHaveBeenCalledWith(viewerId, user.id);
    expect(result).toStrictEqual({
      data: {
        bio: user.bio,
        birthday: null,
        canViewFollowLists: true,
        canViewPosts: true,
        createdAt: now.toISOString(),
        displayName: user.displayName,
        followersCount: user.followersCount,
        followingCount: user.followingCount,
        id: user.id,
        isFollowing: true,
        isPrivate: false,
        isSelf: false,
        relationship: 'follower',
        username: user.username,
      },
      ok: true,
    });
  });

  it('returns not_found for an unknown username', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(null);

    await expect(service.getProfile({ auth, username: 'unknown' })).resolves.toStrictEqual({
      error: { code: 'users.not_found', message: 'User is not found' },
      ok: false,
    });
  });

  it('marks the own profile with the self relationship', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(user);
    follows.relationship.mockResolvedValue('self');

    const result = await service.getProfile({
      auth: { principal: { ...auth.principal, userId } },
      username: 'alice',
    });

    expect(result).toMatchObject({
      data: { isFollowing: false, isSelf: true, relationship: 'self' },
      ok: true,
    });
  });

  it('normalizes empty profile fields to null', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    users.updateProfile.mockResolvedValue({
      ...user,
      bio: null,
      birthday: null,
      displayName: null,
    });

    const result = await service.update({
      auth,
      bio: '   ',
      birthday: null,
      displayName: '',
    });

    expect(users.updateProfile).toHaveBeenCalledWith(userId, {
      bio: null,
      birthday: null,
      displayName: null,
    });
    expect(result).toMatchObject({ data: { bio: null, birthday: null, displayName: null } });
  });

  it('converts a birthday string to a date', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findById.mockResolvedValue(user);
    users.updateProfile.mockResolvedValue(user);

    await service.update({ auth, birthday: '1995-05-20' });

    expect(users.updateProfile).toHaveBeenCalledWith(userId, {
      birthday: new Date('1995-05-20T00:00:00.000Z'),
    });
  });

  it('returns the own profile with email and privacy settings', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findById.mockResolvedValue(user);

    const result = await service.me({ auth });

    expect(result).toMatchObject({
      data: {
        email: user.email,
        isSelf: true,
        privacy: {
          bioVisibility: 'everyone',
          birthdayVisibility: 'friends',
          displayNameVisibility: 'everyone',
          followListsVisibility: 'everyone',
          isPrivate: false,
        },
        relationship: 'self',
      },
      ok: true,
    });
  });

  it('maps search results to visibility-aware summaries', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.search.mockResolvedValue(page([{ isFollowing: false, user }], 'cursor'));
    follows.relationships.mockResolvedValue(new Map([[user.id, 'follower']]));

    const result = await service.search({ auth, limit: 20, q: 'ali' });

    expect(users.search).toHaveBeenCalledWith('ali', viewerId, 20, undefined);
    expect(follows.relationships).toHaveBeenCalledWith(viewerId, [user.id]);
    expect(result).toStrictEqual({
      data: {
        items: [
          {
            displayName: user.displayName,
            id: user.id,
            isFollowing: true,
            isPrivate: false,
            username: user.username,
          },
        ],
        nextCursor: 'cursor',
      },
      ok: true,
    });
  });

  it('returns followers through the repository', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(user);
    follows.relationship.mockResolvedValue('none');
    follows.relationships.mockResolvedValue(new Map());
    users.listFollowers.mockResolvedValue(page([{ isFollowing: false, user }]));

    const result = await service.followers({ auth, limit: 20, username: 'alice' });

    expect(users.listFollowers).toHaveBeenCalledWith(userId, viewerId, 20, undefined);
    expect(result).toMatchObject({ data: { items: [{ id: user.id }], nextCursor: null } });
  });

  it('hides follow lists when the profile does not allow them', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({ ...user, followListsVisibility: 'friends' });
    follows.relationship.mockResolvedValue('following');

    await expect(service.followers({ auth, limit: 20, username: 'alice' })).resolves.toStrictEqual({
      error: { code: 'profile.hidden', message: 'Follow lists are hidden' },
      ok: false,
    });
    expect(users.listFollowers).not.toHaveBeenCalled();
  });

  it('returns not_found for followers of an unknown user', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(null);

    await expect(
      service.followers({ auth, limit: 20, username: 'unknown' }),
    ).resolves.toMatchObject({ ok: false });
  });

  it('returns following through the repository', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(user);
    follows.relationship.mockResolvedValue('none');
    follows.relationships.mockResolvedValue(new Map());
    users.listFollowing.mockResolvedValue(page([]));

    await expect(service.following({ auth, limit: 20, username: 'alice' })).resolves.toStrictEqual({
      data: { items: [], nextCursor: null },
      ok: true,
    });
  });
});
