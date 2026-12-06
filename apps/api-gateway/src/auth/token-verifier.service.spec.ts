/* eslint-disable eslint/no-magic-numbers, import/no-nodejs-modules, node/no-sync, typescript/switch-exhaustiveness-check, unicorn/no-null */
import { generateKeyPairSync } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import { AuthTokenError, issueAccessToken } from '@social-network/auth';
import { PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import type { Env } from '../config/env';
import type { RedisService } from '../redis/redis.service';
import { TokenVerifierService } from './token-verifier.service';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' },
});

const issuerOptions = {
  accessTtlSeconds: 900,
  audience: 'social-network-api',
  issuer: 'social-network',
  privateKey,
  refreshTtlSeconds: 604_800,
};

const accessInput = {
  email: 'alice@example.com',
  permissions: [PERMISSIONS.ProfileRead],
  roles: [ROLE_CODES.User],
  sessionId: '019a8f5c-0000-7000-8000-000000000001',
  userId: '019a8f5c-0000-7000-8000-000000000002',
  username: 'alice',
};

function createVerifier(exists = 0, revokedAfter: string | null = null): TokenVerifierService {
  const config = {
    get: jest.fn((key: keyof Env) => {
      switch (key) {
        case 'JWT_AUDIENCE': {
          return 'social-network-api';
        }
        case 'JWT_ISSUER': {
          return 'social-network';
        }
        case 'JWT_KEY_ID': {
          return 'test-key';
        }
        case 'JWT_PUBLIC_KEY_BASE64': {
          return Buffer.from(publicKey).toString('base64');
        }
        default: {
          return null;
        }
      }
    }),
  } as unknown as ConfigService<Env, true>;
  const redis = {
    client: {
      exists: jest.fn().mockResolvedValue(exists),
      get: jest.fn().mockResolvedValue(revokedAfter),
    },
  } as unknown as RedisService;

  return new TokenVerifierService(config, redis);
}

describe('TokenVerifierService', () => {
  it('verifies a signed access token', async () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const verifier = createVerifier();

    await expect(verifier.verify(issued.token)).resolves.toMatchObject({
      sub: accessInput.userId,
    });
  });

  it('rejects a token whose id is denied', async () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const verifier = createVerifier(1);

    await expect(verifier.verify(issued.token)).rejects.toBeInstanceOf(AuthTokenError);
  });

  it('rejects a token issued before the user-wide revocation', async () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const verifier = createVerifier(0, String(Date.now()));

    await expect(verifier.verify(issued.token)).rejects.toBeInstanceOf(AuthTokenError);
  });

  it('accepts a token issued after the user-wide revocation', async () => {
    expect.hasAssertions();

    const issued = issueAccessToken(accessInput, issuerOptions);
    const verifier = createVerifier(0, String(Date.now() - 86_400_000));

    await expect(verifier.verify(issued.token)).resolves.toMatchObject({
      sub: accessInput.userId,
    });
  });
});
