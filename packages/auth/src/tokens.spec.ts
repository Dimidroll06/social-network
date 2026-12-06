/* eslint-disable eslint/no-magic-numbers, import/no-nodejs-modules, node/no-sync */
import { generateKeyPairSync } from 'node:crypto';
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import { AuthTokenError } from './errors.js';
import {
  issueAccessToken,
  issueRefreshToken,
  toAuthPrincipal,
  type TokenIssuerOptions,
  type TokenVerifierOptions,
  verifyAccessToken,
  verifyRefreshToken,
} from './tokens.js';

const issuer = 'social-network';
const audience = 'social-network-api';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' },
});

const issuerOptions: TokenIssuerOptions = {
  accessTtlSeconds: 900,
  audience,
  issuer,
  keyId: 'test-key',
  privateKey,
  refreshTtlSeconds: 604_800,
};

const verifierOptions: TokenVerifierOptions = {
  audience,
  issuer,
  publicKey,
};

const accessInput = {
  email: 'alice@example.com',
  permissions: [PERMISSIONS.ProfileRead, PERMISSIONS.PostCreate],
  roles: [ROLE_CODES.User],
  sessionId: '019a8f5c-0000-7000-8000-000000000001',
  userId: '019a8f5c-0000-7000-8000-000000000002',
  username: 'alice',
};

function errorReason(run: () => unknown): string | undefined {
  try {
    run();
    return undefined;
  } catch (error) {
    if (error instanceof AuthTokenError) {
      return error.reason;
    }

    throw error;
  }
}

function issueTestRefreshToken(): string {
  return issueRefreshToken(
    { sessionId: accessInput.sessionId, userId: accessInput.userId },
    issuerOptions,
  ).token;
}

describe('JWT tokens', () => {
  it('issues and verifies an access token', () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const claims = verifyAccessToken(issued.token, verifierOptions);

    expect(claims).toMatchObject({
      email: accessInput.email,
      permissions: accessInput.permissions,
      roles: accessInput.roles,
      sid: accessInput.sessionId,
      sub: accessInput.userId,
      type: 'access',
      username: accessInput.username,
    });
    expect(claims.jti).toBe(issued.tokenId);
    expect(claims.exp - claims.iat).toBe(900);
  });

  it('issues and verifies a refresh token', () => {
    expect.hasAssertions();

    const issued = issueRefreshToken(
      {
        sessionId: accessInput.sessionId,
        userId: accessInput.userId,
      },
      issuerOptions,
    );
    const claims = verifyRefreshToken(issued.token, verifierOptions);

    expect(claims).toMatchObject({
      sid: accessInput.sessionId,
      sub: accessInput.userId,
      type: 'refresh',
    });
    expect(claims.jti).toBe(issued.tokenId);
    expect(claims.exp - claims.iat).toBe(604_800);
  });

  it('builds a principal from access claims', () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const claims = verifyAccessToken(issued.token, verifierOptions);

    expect(toAuthPrincipal(claims)).toStrictEqual({
      permissions: accessInput.permissions,
      roles: accessInput.roles,
      sessionId: accessInput.sessionId,
      tokenId: issued.tokenId,
      userId: accessInput.userId,
    });
  });

  it('rejects a refresh token where an access token is expected', () => {
    expect.hasAssertions();

    expect(errorReason(() => verifyAccessToken(issueTestRefreshToken(), verifierOptions))).toBe(
      'wrong_type',
    );
  });

  it('rejects a token signed by another key', () => {
    expect.hasAssertions();

    const other = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
      publicKeyEncoding: { format: 'pem', type: 'spki' },
    });
    const issued = issueAccessToken(accessInput, {
      ...issuerOptions,
      privateKey: other.privateKey,
    });

    expect(errorReason(() => verifyAccessToken(issued.token, verifierOptions))).toBe(
      'invalid_signature',
    );
  });

  it('rejects a token with another issuer', () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, { ...issuerOptions, issuer: 'someone-else' });

    expect(errorReason(() => verifyAccessToken(issued.token, verifierOptions))).toBe(
      'invalid_signature',
    );
  });

  it('rejects an expired token', () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, { ...issuerOptions, accessTtlSeconds: -1 });

    expect(errorReason(() => verifyAccessToken(issued.token, verifierOptions))).toBe('expired');
  });
});
