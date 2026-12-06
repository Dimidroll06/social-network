import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  type AccessTokenClaims,
  AUTH_ERROR_CODES,
  PERMISSIONS,
  ROLE_CODES,
} from '@social-network/contracts';
import type { AuthenticatedRequest } from './auth.types';
import { PermissionsGuard } from './permissions.guard';
import type { PermissionRequirement } from './permissions.decorator';

const user: AccessTokenClaims = {
  aud: 'social-network-api',
  email: 'alice@example.com',
  exp: 1_800_000_000,
  iat: 1_799_999_100,
  iss: 'social-network',
  jti: '019a8f5c-0000-7000-8000-000000000003',
  permissions: [PERMISSIONS.ProfileRead, PERMISSIONS.PostCreate],
  roles: [ROLE_CODES.User],
  sid: '019a8f5c-0000-7000-8000-000000000002',
  sub: '019a8f5c-0000-7000-8000-000000000001',
  type: 'access',
  username: 'alice',
};

function createContext(currentUser?: AccessTokenClaims): ExecutionContext {
  const request = { user: currentUser } as AuthenticatedRequest;

  return {
    getClass: jest.fn(),
    getHandler: jest.fn(),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function createGuard(requirement?: PermissionRequirement): PermissionsGuard {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(requirement),
  } as unknown as Reflector;

  return new PermissionsGuard(reflector);
}

describe('PermissionsGuard', () => {
  it('allows a route without permission requirements', () => {
    expect.hasAssertions();

    expect(createGuard().canActivate(createContext(user))).toBe(true);
  });

  it('rejects an anonymous request on a protected route', () => {
    expect.hasAssertions();

    const guard = createGuard({
      mode: 'all',
      permissions: [PERMISSIONS.ProfileRead],
    });

    expect(() => guard.canActivate(createContext())).toThrow(UnauthorizedException);
  });

  it('allows a request that has every required permission', () => {
    expect.hasAssertions();

    const guard = createGuard({
      mode: 'all',
      permissions: [PERMISSIONS.ProfileRead, PERMISSIONS.PostCreate],
    });

    expect(guard.canActivate(createContext(user))).toBe(true);
  });

  it('rejects a request that misses one of the required permissions', () => {
    expect.hasAssertions();

    const guard = createGuard({
      mode: 'all',
      permissions: [PERMISSIONS.ProfileRead, PERMISSIONS.AdminManage],
    });

    expect(() => guard.canActivate(createContext(user))).toThrow(ForbiddenException);
  });

  it('allows any one of the required permissions in "any" mode', () => {
    expect.hasAssertions();

    const guard = createGuard({
      mode: 'any',
      permissions: [PERMISSIONS.AdminManage, PERMISSIONS.PostCreate],
    });

    expect(guard.canActivate(createContext(user))).toBe(true);
  });

  it('reports the missing permissions in the error response', () => {
    expect.hasAssertions();

    const guard = createGuard({
      mode: 'all',
      permissions: [PERMISSIONS.AdminManage],
    });
    let error: unknown;

    try {
      guard.canActivate(createContext(user));
    } catch (error_) {
      error = error_;
    }

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: AUTH_ERROR_CODES.PermissionDenied,
      details: { required: [PERMISSIONS.AdminManage] },
    });
  });
});
