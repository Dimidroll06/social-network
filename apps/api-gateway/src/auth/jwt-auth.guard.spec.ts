import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { AuthTokenError } from '@social-network/auth';
import { type AccessTokenClaims, AUTH_ERROR_CODES } from '@social-network/contracts';
import type { AuthenticatedRequest } from './auth.types';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { TokenVerifierService } from './token-verifier.service';

const claims: AccessTokenClaims = {
  aud: 'social-network-api',
  email: 'alice@example.com',
  exp: 1_800_000_000,
  iat: 1_799_999_100,
  iss: 'social-network',
  jti: '019a8f5c-0000-7000-8000-000000000003',
  permissions: ['profile:read'],
  roles: ['user'],
  sid: '019a8f5c-0000-7000-8000-000000000002',
  sub: '019a8f5c-0000-7000-8000-000000000001',
  type: 'access',
  username: 'alice',
};

function createContext(headers: Record<string, string> = {}): {
  context: ExecutionContext;
  request: AuthenticatedRequest;
} {
  const request = { headers } as unknown as AuthenticatedRequest;
  const context = {
    getClass: jest.fn(),
    getHandler: jest.fn(),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  return { context, request };
}

function createGuard(isPublic: boolean | undefined, verify: jest.Mock): JwtAuthGuard {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(isPublic),
  } as unknown as Reflector;
  const tokens = { verify } as unknown as TokenVerifierService;

  return new JwtAuthGuard(reflector, tokens);
}

describe('JwtAuthGuard', () => {
  it('allows a public route without a token', async () => {
    expect.hasAssertions();

    const guard = createGuard(true, jest.fn());
    const { context } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects a missing bearer token', async () => {
    expect.hasAssertions();

    const guard = createGuard(undefined, jest.fn());
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a malformed authorization header', async () => {
    expect.hasAssertions();

    const guard = createGuard(undefined, jest.fn());
    const { context } = createContext({ authorization: 'Basic abc' });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches verified claims to the request', async () => {
    expect.hasAssertions();

    const verify = jest.fn().mockResolvedValue(claims);
    const guard = createGuard(undefined, verify);
    const { context, request } = createContext({ authorization: 'Bearer token' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verify).toHaveBeenCalledWith('token');
    expect(request.user).toBe(claims);
  });

  it('maps an expired token to the token_expired code', async () => {
    expect.hasAssertions();

    const verify = jest.fn().mockRejectedValue(new AuthTokenError('expired', 'Token expired'));
    const guard = createGuard(undefined, verify);
    const { context } = createContext({ authorization: 'Bearer token' });

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: AUTH_ERROR_CODES.TokenExpired },
    });
  });

  it('maps an invalid token to the invalid_token code', async () => {
    expect.hasAssertions();

    const verify = jest
      .fn()
      .mockRejectedValue(new AuthTokenError('invalid_signature', 'Token signature is invalid'));
    const guard = createGuard(undefined, verify);
    const { context } = createContext({ authorization: 'Bearer token' });

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: AUTH_ERROR_CODES.InvalidToken },
    });
  });

  it('rethrows unexpected errors', async () => {
    expect.hasAssertions();

    const failure = new Error('boom');
    const guard = createGuard(undefined, jest.fn().mockRejectedValue(failure));
    const { context } = createContext({ authorization: 'Bearer token' });

    await expect(guard.canActivate(context)).rejects.toBe(failure);
  });
});
