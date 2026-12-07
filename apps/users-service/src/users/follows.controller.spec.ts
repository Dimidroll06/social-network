/* eslint-disable typescript/unbound-method */
import { PERMISSIONS, ROLE_CODES, usersContract, UsersPatterns } from '@social-network/contracts';
import { FollowsController } from './follows.controller';
import type { FollowsService } from './follows.service';

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000001',
    tokenId: '019a8f5c-0000-7000-8000-000000000002',
    userId: '019a8f5c-0000-7000-8000-000000000003',
  },
};

describe('FollowsController', () => {
  it('returns a contract-compatible follow state', async () => {
    expect.hasAssertions();

    const follows = {
      follow: jest
        .fn()
        .mockResolvedValue({ data: { followersCount: 1, following: true }, ok: true }),
      unfollow: jest.fn(),
    } as unknown as jest.Mocked<FollowsService>;
    const controller = new FollowsController(follows);

    const response = await controller.follow({ auth, username: 'bob' });

    expect(usersContract[UsersPatterns.Follow].response.parse(response)).toStrictEqual(response);
  });

  it('delegates unfollow', async () => {
    expect.hasAssertions();

    const follows = {
      follow: jest.fn(),
      unfollow: jest
        .fn()
        .mockResolvedValue({ data: { followersCount: 0, following: false }, ok: true }),
    } as unknown as jest.Mocked<FollowsService>;
    const controller = new FollowsController(follows);

    await controller.unfollow({ auth, username: 'bob' });

    expect(follows.unfollow).toHaveBeenCalledWith({ auth, username: 'bob' });
  });
});
