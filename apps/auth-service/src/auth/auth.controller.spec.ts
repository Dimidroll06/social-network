import {
  authContract,
  AuthPatterns,
  type AuthSession,
  PERMISSIONS,
  ROLE_CODES,
  type SuccessResponse,
} from '@social-network/contracts';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const sessionId = '019a8f5c-0000-7000-8000-000000000002';
const tokenId = '019a8f5c-0000-7000-8000-000000000003';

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
    createdAt: '2026-12-07T00:00:00.000Z',
    email: 'alice@example.com',
    id: userId,
    username: 'alice',
  },
};

const success: SuccessResponse = { success: true };

function createController(): AuthController {
  const service = {
    assignRole: jest.fn().mockResolvedValue({ data: success, ok: true }),
    checkPermission: jest
      .fn()
      .mockResolvedValue({ data: { allowed: true, permissions: [], roles: [] }, ok: true }),
    issueSession: jest.fn().mockResolvedValue({ data: authSession, ok: true }),
    logout: jest.fn().mockResolvedValue({ data: success, ok: true }),
    refresh: jest.fn().mockResolvedValue({ data: authSession, ok: true }),
    removeUser: jest.fn().mockResolvedValue({ data: success, ok: true }),
    revokeUserSessions: jest.fn().mockResolvedValue({ data: success, ok: true }),
  } as unknown as AuthService;

  return new AuthController(service);
}

describe('AuthController', () => {
  it('returns a contract-compatible session', async () => {
    expect.hasAssertions();

    const controller = createController();
    const response = await controller.issueSession({
      assignDefaultRole: true,
      user: authSession.user,
    });

    expect(authContract[AuthPatterns.IssueSession].response.parse(response)).toStrictEqual(
      response,
    );
  });

  it('returns a contract-compatible refresh result', async () => {
    expect.hasAssertions();

    const controller = createController();
    const response = await controller.refresh({ refreshToken: 'refresh-token' });

    expect(authContract[AuthPatterns.Refresh].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible logout result', async () => {
    expect.hasAssertions();

    const controller = createController();
    const response = await controller.logout({
      auth: {
        principal: {
          permissions: [PERMISSIONS.ProfileRead],
          roles: [ROLE_CODES.User],
          sessionId,
          tokenId,
          userId,
        },
      },
      refreshToken: 'refresh-token',
    });

    expect(authContract[AuthPatterns.Logout].response.parse(response)).toStrictEqual(response);
  });

  it('returns a contract-compatible permission check', async () => {
    expect.hasAssertions();

    const controller = createController();
    const response = await controller.checkPermission({
      permission: PERMISSIONS.ProfileRead,
      userId,
    });

    expect(authContract[AuthPatterns.CheckPermission].response.parse(response)).toStrictEqual(
      response,
    );
  });
});
