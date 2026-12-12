/* eslint-disable eslint/id-length, unicorn/no-null */
/* eslint-disable typescript/unbound-method */
import { toAuthPrincipal } from '@social-network/auth';
import { type AccessTokenClaims, PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import { UsersController } from './users.controller';
import type { UsersRpcService } from './users-rpc.service';

const claims: AccessTokenClaims = {
  aud: 'social-network-api',
  email: 'alice@example.com',
  exp: 1_800_000_000,
  iat: 1_799_999_100,
  iss: 'social-network',
  jti: '019a8f5c-0000-7000-8000-000000000001',
  permissions: [PERMISSIONS.ProfileRead, PERMISSIONS.ProfileWrite],
  roles: [ROLE_CODES.User],
  sid: '019a8f5c-0000-7000-8000-000000000002',
  sub: '019a8f5c-0000-7000-8000-000000000003',
  type: 'access',
  username: 'alice',
};

const auth = { principal: toAuthPrincipal(claims) };

function createController(): {
  controller: UsersController;
  rpc: jest.Mocked<UsersRpcService>;
} {
  const rpc = {
    changeIdentity: jest.fn(),
    follow: jest.fn(),
    followers: jest.fn(),
    following: jest.fn(),
    getProfile: jest.fn(),
    me: jest.fn(),
    search: jest.fn(),
    unfollow: jest.fn(),
    updatePrivacy: jest.fn(),
    updateProfile: jest.fn(),
  } as unknown as jest.Mocked<UsersRpcService>;

  return { controller: new UsersController(rpc), rpc };
}

describe('UsersController', () => {
  it('searches users with the auth context', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();
    rpc.search.mockResolvedValue({ items: [], nextCursor: null });

    await controller.search(claims, { limit: 20, q: 'ali' });

    expect(rpc.search).toHaveBeenCalledWith({ auth, limit: 20, q: 'ali' });
  });

  it('reads the own profile', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.me(claims);

    expect(rpc.me).toHaveBeenCalledWith({ auth });
  });

  it('passes profile fields to the update call', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.update(claims, { bio: 'Backend', displayName: 'Alice' });

    expect(rpc.updateProfile).toHaveBeenCalledWith({
      auth,
      bio: 'Backend',
      displayName: 'Alice',
    });
  });

  it('passes privacy fields to the privacy update call', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.updatePrivacy(claims, { bioVisibility: 'friends', isPrivate: true });

    expect(rpc.updatePrivacy).toHaveBeenCalledWith({
      auth,
      bioVisibility: 'friends',
      isPrivate: true,
    });
  });

  it('passes identity fields to the identity change call', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.changeIdentity(claims, {
      currentPassword: 'password',
      username: 'alice_new',
    });

    expect(rpc.changeIdentity).toHaveBeenCalledWith({
      auth,
      currentPassword: 'password',
      username: 'alice_new',
    });
  });

  it('routes follow and unfollow by username', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.follow(claims, 'bob');
    await controller.unfollow(claims, 'bob');

    expect(rpc.follow).toHaveBeenCalledWith({ auth, username: 'bob' });
    expect(rpc.unfollow).toHaveBeenCalledWith({ auth, username: 'bob' });
  });

  it('passes pagination to the follower lists', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.followers(claims, 'bob', { cursor: 'next', limit: 10 });
    await controller.following(claims, 'bob', { limit: 20 });

    expect(rpc.followers).toHaveBeenCalledWith({
      auth,
      cursor: 'next',
      limit: 10,
      username: 'bob',
    });
    expect(rpc.following).toHaveBeenCalledWith({ auth, limit: 20, username: 'bob' });
  });
});
