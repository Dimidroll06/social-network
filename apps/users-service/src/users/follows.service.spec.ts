/* eslint-disable typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import type { FollowsRepository } from './follows.repository';
import { FollowsService } from './follows.service';
import type { UserRecord, UsersRepository } from './users.repository';

const now = new Date('2026-12-07T00:00:00.000Z');
const userId = '019a8f5c-0000-7000-8000-000000000001';
const targetId = '019a8f5c-0000-7000-8000-000000000002';

const target: UserRecord = {
  bio: null,
  bioVisibility: 'everyone',
  birthday: null,
  birthdayVisibility: 'friends',
  createdAt: now,
  displayName: null,
  displayNameVisibility: 'everyone',
  email: 'bob@example.com',
  followListsVisibility: 'everyone',
  followersCount: 0,
  followingCount: 0,
  id: targetId,
  isPrivate: false,
  passwordHash: 'password-hash',
  updatedAt: now,
  username: 'bob',
  usernameLower: 'bob',
};

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000003',
    tokenId: '019a8f5c-0000-7000-8000-000000000004',
    userId,
  },
};

function createHarness(): {
  follows: jest.Mocked<FollowsRepository>;
  service: FollowsService;
  users: jest.Mocked<UsersRepository>;
} {
  const users = {
    findByUsernameLower: jest.fn(),
  } as unknown as jest.Mocked<UsersRepository>;
  const follows = {
    follow: jest.fn(),
    unfollow: jest.fn(),
  } as unknown as jest.Mocked<FollowsRepository>;

  return { follows, service: new FollowsService(users, follows), users };
}

describe('FollowsService', () => {
  it('follows a user through the repository', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(target);
    follows.follow.mockResolvedValue({ followersCount: 1, following: true });

    await expect(service.follow({ auth, username: 'BOB' })).resolves.toStrictEqual({
      data: { followersCount: 1, following: true },
      ok: true,
    });
    expect(users.findByUsernameLower).toHaveBeenCalledWith('bob');
    expect(follows.follow).toHaveBeenCalledWith(userId, targetId);
  });

  it('rejects following yourself', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({ ...target, id: userId });

    await expect(service.follow({ auth, username: 'alice' })).resolves.toStrictEqual({
      error: { code: 'users.follow_self', message: 'You cannot follow yourself' },
      ok: false,
    });
    expect(follows.follow).not.toHaveBeenCalled();
  });

  it('returns not_found for an unknown user', async () => {
    expect.hasAssertions();

    const { service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(null);

    await expect(service.follow({ auth, username: 'unknown' })).resolves.toMatchObject({
      error: { code: 'users.not_found' },
      ok: false,
    });
  });

  it('unfollows a user through the repository', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue(target);
    follows.unfollow.mockResolvedValue({ followersCount: 0, following: false });

    await expect(service.unfollow({ auth, username: 'bob' })).resolves.toStrictEqual({
      data: { followersCount: 0, following: false },
      ok: true,
    });
  });

  it('does not call the repository when unfollowing yourself', async () => {
    expect.hasAssertions();

    const { follows, service, users } = createHarness();
    users.findByUsernameLower.mockResolvedValue({ ...target, id: userId });

    await expect(service.unfollow({ auth, username: 'bob' })).resolves.toMatchObject({
      ok: false,
    });
    expect(follows.unfollow).not.toHaveBeenCalled();
  });
});
