/* eslint-disable import/exports-last, import/no-nodejs-modules */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  issueAccessToken,
  issueRefreshToken,
  type TokenIssuerOptions,
  type TokenVerifierOptions,
  verifyRefreshToken,
} from '@social-network/auth';
import type { AuthSession, RefreshTokenClaims } from '@social-network/contracts';
import type { Env } from '../config/env';
import type { UserWithAuthorization } from '../users/users.repository';
import { toPublicUser } from './auth.mapper';

export interface IssuedSession {
  refreshTokenId: string;
  session: AuthSession;
  sessionId: string;
}

function decodeKey(value: string): string {
  return Buffer.from(value, 'base64').toString('utf8');
}

@Injectable()
export class TokenService {
  private readonly issuerOptions: TokenIssuerOptions;
  private readonly verifierOptions: TokenVerifierOptions;

  constructor(config: ConfigService<Env, true>) {
    const privateKey = decodeKey(config.get('JWT_PRIVATE_KEY_BASE64', { infer: true }));
    const publicKey = decodeKey(config.get('JWT_PUBLIC_KEY_BASE64', { infer: true }));
    const issuer = config.get('JWT_ISSUER', { infer: true });
    const audience = config.get('JWT_AUDIENCE', { infer: true });
    const keyId = config.get('JWT_KEY_ID', { infer: true });
    const accessTtlSeconds = config.get('JWT_ACCESS_TTL_SECONDS', { infer: true });
    const refreshTtlSeconds = config.get('JWT_REFRESH_TTL_SECONDS', { infer: true });

    this.issuerOptions = {
      accessTtlSeconds,
      audience,
      issuer,
      keyId,
      privateKey,
      refreshTtlSeconds,
    };
    this.verifierOptions = {
      audience,
      issuer,
      keyId,
      publicKey,
    };
  }

  get accessTtlSeconds(): number {
    return this.issuerOptions.accessTtlSeconds;
  }

  issueSession(user: UserWithAuthorization, sessionId: string = randomUUID()): IssuedSession {
    const access = issueAccessToken(
      {
        email: user.email,
        permissions: user.authorization.permissions,
        roles: user.authorization.roles,
        sessionId,
        userId: user.id,
        username: user.username,
      },
      this.issuerOptions,
    );
    const refresh = issueRefreshToken(
      {
        sessionId,
        userId: user.id,
      },
      this.issuerOptions,
    );

    return {
      refreshTokenId: refresh.tokenId,
      session: {
        permissions: user.authorization.permissions,
        roles: user.authorization.roles,
        tokens: {
          accessToken: access.token,
          expiresIn: this.issuerOptions.accessTtlSeconds,
          refreshToken: refresh.token,
          tokenType: 'Bearer',
        },
        user: toPublicUser(user),
      },
      sessionId,
    };
  }

  get refreshTtlSeconds(): number {
    return this.issuerOptions.refreshTtlSeconds;
  }

  verifyRefreshToken(token: string): RefreshTokenClaims {
    return verifyRefreshToken(token, this.verifierOptions);
  }
}
