/* eslint-disable import/exports-last, import/no-nodejs-modules */
import { randomUUID } from 'node:crypto';
import {
  JsonWebTokenError,
  type JwtPayload,
  sign as signJwt,
  type SignOptions,
  TokenExpiredError,
  verify as verifySignature,
} from 'jsonwebtoken';
import {
  type AccessTokenClaims,
  accessTokenClaimsSchema,
  type AuthPrincipal,
  type PermissionCode,
  type RefreshTokenClaims,
  refreshTokenClaimsSchema,
  type RoleCode,
} from '@social-network/contracts';
import { AuthTokenError } from './errors.js';

const ALGORITHM = 'RS256';
const MILLISECONDS_PER_SECOND = 1000;

export interface TokenIssuerOptions {
  accessTtlSeconds: number;
  audience: string;
  issuer: string;
  keyId?: string;
  privateKey: string | Buffer;
  refreshTtlSeconds: number;
}

export interface TokenVerifierOptions {
  audience: string;
  issuer: string;
  keyId?: string;
  publicKey: string | Buffer;
}

export interface IssuedToken {
  expiresAt: Date;
  token: string;
  tokenId: string;
}

export interface IssueAccessTokenInput {
  email: string;
  permissions: PermissionCode[];
  roles: RoleCode[];
  sessionId: string;
  tokenId?: string;
  userId: string;
  username: string;
}

export interface IssueRefreshTokenInput {
  sessionId: string;
  tokenId?: string;
  userId: string;
}

interface SignParameters {
  tokenId: string;
  ttlSeconds: number;
}

function buildSignOptions(options: TokenIssuerOptions, parameters: SignParameters): SignOptions {
  const signOptions: SignOptions = {
    algorithm: ALGORITHM,
    audience: options.audience,
    expiresIn: parameters.ttlSeconds,
    issuer: options.issuer,
    jwtid: parameters.tokenId,
  };

  if (options.keyId !== undefined) {
    signOptions.keyid = options.keyId;
  }

  return signOptions;
}

function sign(
  payload: Record<string, unknown>,
  options: TokenIssuerOptions,
  parameters: SignParameters,
): IssuedToken {
  const token = signJwt(payload, options.privateKey, buildSignOptions(options, parameters));

  return {
    expiresAt: new Date(Date.now() + parameters.ttlSeconds * MILLISECONDS_PER_SECOND),
    token,
    tokenId: parameters.tokenId,
  };
}

export function issueAccessToken(
  input: IssueAccessTokenInput,
  options: TokenIssuerOptions,
): IssuedToken {
  const tokenId = input.tokenId ?? randomUUID();

  return sign(
    {
      email: input.email,
      permissions: input.permissions,
      roles: input.roles,
      sid: input.sessionId,
      sub: input.userId,
      type: 'access',
      username: input.username,
    },
    options,
    { tokenId, ttlSeconds: options.accessTtlSeconds },
  );
}

export function issueRefreshToken(
  input: IssueRefreshTokenInput,
  options: TokenIssuerOptions,
): IssuedToken {
  const tokenId = input.tokenId ?? randomUUID();

  return sign(
    {
      sid: input.sessionId,
      sub: input.userId,
      type: 'refresh',
    },
    options,
    { tokenId, ttlSeconds: options.refreshTtlSeconds },
  );
}

function mapVerifyError(error: unknown): AuthTokenError {
  if (error instanceof AuthTokenError) {
    return error;
  }

  if (error instanceof TokenExpiredError) {
    return new AuthTokenError('expired', 'Token expired', { cause: error });
  }

  if (error instanceof JsonWebTokenError) {
    return new AuthTokenError('invalid_signature', 'Token signature is invalid', {
      cause: error,
    });
  }

  return new AuthTokenError('invalid_token', 'Token cannot be verified', { cause: error });
}

function verifyToken(token: string, options: TokenVerifierOptions): JwtPayload {
  try {
    const payload = verifySignature(token, options.publicKey, {
      algorithms: [ALGORITHM],
      audience: options.audience,
      issuer: options.issuer,
    });

    if (typeof payload === 'string') {
      throw new AuthTokenError('invalid_claims', 'JWT payload must be an object');
    }

    return payload;
  } catch (error) {
    throw mapVerifyError(error);
  }
}

export function verifyAccessToken(token: string, options: TokenVerifierOptions): AccessTokenClaims {
  const payload = verifyToken(token, options);

  if (payload.type !== 'access') {
    throw new AuthTokenError('wrong_type', 'Expected an access token');
  }

  const parsed = accessTokenClaimsSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AuthTokenError('invalid_claims', 'JWT claims do not match the contract');
  }

  return parsed.data;
}

export function verifyRefreshToken(
  token: string,
  options: TokenVerifierOptions,
): RefreshTokenClaims {
  const payload = verifyToken(token, options);

  if (payload.type !== 'refresh') {
    throw new AuthTokenError('wrong_type', 'Expected a refresh token');
  }

  const parsed = refreshTokenClaimsSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AuthTokenError('invalid_claims', 'JWT claims do not match the contract');
  }

  return parsed.data;
}

export function toAuthPrincipal(claims: AccessTokenClaims): AuthPrincipal {
  return {
    permissions: claims.permissions,
    roles: claims.roles,
    sessionId: claims.sid,
    tokenId: claims.jti,
    userId: claims.sub,
  };
}
