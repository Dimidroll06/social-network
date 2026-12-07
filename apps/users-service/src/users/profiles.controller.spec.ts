/* eslint-disable typescript/unbound-method, unicorn/no-null */
import { PERMISSIONS, ROLE_CODES, usersContract, UsersPatterns } from '@social-network/contracts';
import { ProfilesController } from './profiles.controller';
import type { ProfilesService } from './profiles.service';

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000001',
    tokenId: '019a8f5c-0000-7000-8000-000000000002',
    userId: '019a8f5c-0000-7000-8000-000000000003',
  },
};

const profile = {
  bio: null,
  birthday: null,
  createdAt: '2026-12-07T00:00:00.000Z',
  displayName: null,
  followersCount: 0,
  followingCount: 0,
  id: auth.principal.userId,
  isFollowing: false,
  isSelf: true,
  username: 'alice',
};

function createController(): {
  controller: ProfilesController;
  profiles: jest.Mocked<ProfilesService>;
} {
  const profiles = {
    followers: jest.fn(),
    following: jest.fn(),
    getProfile: jest.fn(),
    me: jest.fn(),
    search: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<ProfilesService>;

  return { controller: new ProfilesController(profiles), profiles };
}

describe('ProfilesController', () => {
  it('returns a contract-compatible profile', async () => {
    expect.hasAssertions();

    const { controller, profiles } = createController();
    profiles.getProfile.mockResolvedValue({ data: profile, ok: true });

    const response = await controller.getProfile({ auth, username: 'alice' });

    expect(usersContract[UsersPatterns.ProfileGet].response.parse(response)).toStrictEqual(
      response,
    );
  });

  it('delegates profile updates', async () => {
    expect.hasAssertions();

    const { controller, profiles } = createController();
    profiles.update.mockResolvedValue({
      data: { ...profile, email: 'alice@example.com' },
      ok: true,
    });

    await controller.update({ auth, displayName: 'Alice' });

    expect(profiles.update).toHaveBeenCalledWith({ auth, displayName: 'Alice' });
  });

  it('delegates pagination for followers', async () => {
    expect.hasAssertions();

    const { controller, profiles } = createController();
    profiles.followers.mockResolvedValue({ data: { items: [], nextCursor: null }, ok: true });

    await controller.followers({ auth, limit: 20, username: 'alice' });

    expect(profiles.followers).toHaveBeenCalledWith({ auth, limit: 20, username: 'alice' });
  });
});
