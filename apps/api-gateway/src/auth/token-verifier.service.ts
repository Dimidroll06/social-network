/* eslint-disable eslint/no-magic-numbers */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  authRedisKeys,
  AuthTokenError,
  type TokenVerifierOptions,
  verifyAccessToken,
} from '@social-network/auth';
import type { AccessTokenClaims } from '@social-network/contracts';
import type { Env } from '../config/env';
import { RedisService } from '../redis/redis.service';

const MILLISECONDS_PER_SECOND = 1000;

function decodeKey(value: string): string {
  return Buffer.from(value, 'base64').toString('utf8');
}

@Injectable()
export class TokenVerifierService {
  private readonly options: TokenVerifierOptions;

  constructor(
    config: ConfigService<Env, true>,
    private readonly redis: RedisService,
  ) {
    this.options = {
      audience: config.get('JWT_AUDIENCE', { infer: true }),
      issuer: config.get('JWT_ISSUER', { infer: true }),
      keyId: config.get('JWT_KEY_ID', { infer: true }),
      publicKey: decodeKey(config.get('JWT_PUBLIC_KEY_BASE64', { infer: true })),
    };
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    const claims = verifyAccessToken(token, this.options);
    const denied = await this.redis.client.exists(authRedisKeys.accessDenied(claims.jti));

    if (denied > 0) {
      throw new AuthTokenError('invalid_token', 'Access token is revoked');
    }

    const revokedAfter = await this.redis.client.get(authRedisKeys.revokedAfter(claims.sub));

    if (revokedAfter !== null) {
      const revokedAt = Number(revokedAfter);

      if (Number.isFinite(revokedAt) && claims.iat * MILLISECONDS_PER_SECOND < revokedAt) {
        throw new AuthTokenError('invalid_token', 'Access token is revoked');
      }
    }

    return claims;
  }
}
