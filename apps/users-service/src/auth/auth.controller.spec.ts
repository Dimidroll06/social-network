import {
  type AuthSession,
  PERMISSIONS,
  ROLE_CODES,
  type SuccessResponse,
  usersContract,
  UsersPatterns,
} from '@social-network/contracts';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';

const authSession: AuthSession = {
  permissions: [PERMISSIONS.ProfileRead],
  roles: [ROLE_CODES.User],
  tokens: {
    accessToken: 'access-token',
    expiresIn: 900,
    refreshToken: 'refresh-token',
    tokenType: 'Bearer',
  },
  user: {
    createdAt: '2026-12-06T00:00:00.000Z',
    email: 'alice@example.com',
    id: '019a8f5c-0000-7000-8000-000000000001',
    username: 'alice',
  },
};

const success: SuccessResponse = { success: true };

function createController(result: unknown): AuthController {
  const service = {
    changePassword: jest.fn().mockResolvedValue(result),
    login: jest.fn().mockResolvedValue(result),
    logout: jest.fn().mockResolvedValue(result),
    refresh: jest.fn().mockResolvedValue(result),
    register: jest.fn().mockResolvedValue(result),
  } as unknown as AuthService;

  return new AuthController(service);
}

describe('AuthController', () => {
  it('returns a contract-compatible registration result', async () => {
    expect.hasAssertions();

    const controller = createController({ data: authSession, ok: true });
    const response = await controller.register({
      email: 'alice@example.com',
      password: 'correct horse battery staple',
      username: 'alice',
    });

    expect(usersContract[UsersPatterns.Register].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible login result', async () => {
    expect.hasAssertions();

    const controller = createController({ data: authSession, ok: true });
    const response = await controller.login({
      email: 'alice@example.com',
      password: 'correct horse battery staple',
    });

    expect(usersContract[UsersPatterns.Login].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible refresh result', async () => {
    expect.hasAssertions();

    const controller = createController({ data: authSession, ok: true });
    const response = await controller.refresh({ refreshToken: 'refresh-token' });

    expect(usersContract[UsersPatterns.Refresh].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible logout result', async () => {
    expect.hasAssertions();

    const controller = createController({ data: success, ok: true });
    const response = await controller.logout({
      auth: {
        principal: {
          permissions: [PERMISSIONS.ProfileRead],
          roles: [ROLE_CODES.User],
          sessionId: '019a8f5c-0000-7000-8000-000000000002',
          tokenId: '019a8f5c-0000-7000-8000-000000000003',
          userId: '019a8f5c-0000-7000-8000-000000000001',
        },
      },
      refreshToken: 'refresh-token',
    });

    expect(usersContract[UsersPatterns.Logout].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible change-password result', async () => {
    expect.hasAssertions();

    const controller = createController({ data: success, ok: true });
    const response = await controller.changePassword({
      auth: {
        principal: {
          permissions: [PERMISSIONS.ProfileRead],
          roles: [ROLE_CODES.User],
          sessionId: '019a8f5c-0000-7000-8000-000000000002',
          tokenId: '019a8f5c-0000-7000-8000-000000000003',
          userId: '019a8f5c-0000-7000-8000-000000000001',
        },
      },
      currentPassword: 'old-password',
      newPassword: 'new-password',
    });

    expect(usersContract[UsersPatterns.ChangePassword].response.parse(response)).toStrictEqual(
      response,
    );
  });
});
