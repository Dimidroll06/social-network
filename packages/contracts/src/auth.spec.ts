import {
  type AccessTokenClaims,
  accessTokenClaimsSchema,
  API_ERROR_CODES,
  apiErrorSchema,
  authContextSchema,
  authSessionSchema,
  PERMISSIONS,
  registerRequestSchema,
  ROLE_CODES,
  rpcResultSchema,
  successResponseSchema,
} from './auth.js';

const userId = '019a8f5c-0000-7000-8000-000000000001';
const sessionId = '019a8f5c-0000-7000-8000-000000000002';
const tokenId = '019a8f5c-0000-7000-8000-000000000003';
const timestamp = new Date().toISOString();

describe('auth schemas', () => {
  it('accepts a valid registration request', () => {
    expect.hasAssertions();

    const request = {
      email: 'alice@example.com',
      password: 'correct horse battery staple',
      username: 'alice_01',
    };

    expect(registerRequestSchema.parse(request)).toStrictEqual(request);
  });

  it('rejects a registration request with a weak password', () => {
    expect.hasAssertions();

    expect(
      registerRequestSchema.safeParse({
        email: 'alice@example.com',
        password: 'short',
        username: 'alice',
      }).success,
    ).toBe(false);
  });

  it('rejects a registration request with an invalid username', () => {
    expect.hasAssertions();

    expect(
      registerRequestSchema.safeParse({
        email: 'alice@example.com',
        password: 'correct horse battery staple',
        username: 'alice smith',
      }).success,
    ).toBe(false);
  });

  it('accepts an auth session', () => {
    expect.hasAssertions();

    const session = {
      permissions: [PERMISSIONS.ProfileRead],
      roles: [ROLE_CODES.User],
      tokens: {
        accessToken: 'access',
        expiresIn: 900,
        refreshToken: 'refresh',
        tokenType: 'Bearer',
      },
      user: {
        createdAt: timestamp,
        email: 'alice@example.com',
        id: userId,
        username: 'alice',
      },
    };

    expect(authSessionSchema.parse(session)).toStrictEqual(session);
  });

  it('accepts an auth context', () => {
    expect.hasAssertions();

    const context = {
      principal: {
        permissions: [PERMISSIONS.PostCreate],
        roles: [ROLE_CODES.User],
        sessionId,
        tokenId,
        userId,
      },
    };

    expect(authContextSchema.parse(context)).toStrictEqual(context);
  });

  it('accepts a valid access token payload', () => {
    expect.hasAssertions();

    const claims: AccessTokenClaims = {
      aud: 'social-network-api',
      email: 'alice@example.com',
      exp: 1_800_000_000,
      iat: 1_799_999_100,
      iss: 'social-network',
      jti: tokenId,
      permissions: [PERMISSIONS.ProfileRead],
      roles: [ROLE_CODES.User],
      sid: sessionId,
      sub: userId,
      type: 'access',
      username: 'alice',
    };

    expect(accessTokenClaimsSchema.parse(claims)).toStrictEqual(claims);
  });
});

describe('rpcResultSchema', () => {
  const schema = rpcResultSchema(successResponseSchema);

  it('accepts a successful result', () => {
    expect.hasAssertions();

    const result = { data: { success: true }, ok: true };

    expect(schema.parse(result)).toStrictEqual(result);
  });

  it('accepts a failed result', () => {
    expect.hasAssertions();

    const result = {
      error: { code: 'auth.invalid_credentials', message: 'Invalid email or password' },
      ok: false,
    };

    expect(schema.parse(result)).toStrictEqual(result);
  });

  it('rejects an unknown error code', () => {
    expect.hasAssertions();

    expect(
      schema.safeParse({
        error: { code: 'auth.unknown', message: 'Unknown' },
        ok: false,
      }).success,
    ).toBe(false);
  });
});

describe('apiErrorSchema', () => {
  it('accepts an api error', () => {
    expect.hasAssertions();

    const error = {
      code: 'auth.unauthorized',
      message: 'Authentication required',
      path: '/auth/me',
      requestId: 'request-1',
      statusCode: 401,
      timestamp,
    };

    expect(apiErrorSchema.parse(error)).toStrictEqual(error);
  });

  it('keeps the api error codes unique', () => {
    expect.hasAssertions();
    expect(new Set(API_ERROR_CODES).size).toBe(API_ERROR_CODES.length);
  });
});
