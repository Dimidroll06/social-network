/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { authRedisKeys } from '@social-network/auth';
import { z } from 'zod';
import { RedisService } from '../redis/redis.service';

const MILLISECONDS_PER_SECOND = 1000;

const refreshSessionSchema = z.strictObject({
  expiresAt: z.number().int().positive(),
  sessionId: z.uuid(),
  userId: z.uuid(),
});

export type RefreshSession = z.infer<typeof refreshSessionSchema>;

export type ConsumeRefreshTokenResult =
  { session: RefreshSession; status: 'ok' } | { status: 'missing' } | { status: 'reused' };

export interface SaveRefreshTokenInput {
  sessionId: string;
  tokenId: string;
  ttlSeconds: number;
  userId: string;
}

@Injectable()
export class RefreshTokenStore {
  constructor(private readonly redis: RedisService) {}

  async save(input: SaveRefreshTokenInput): Promise<void> {
    const session: RefreshSession = {
      expiresAt: Date.now() + input.ttlSeconds * MILLISECONDS_PER_SECOND,
      sessionId: input.sessionId,
      userId: input.userId,
    };

    await this.redis.client
      .multi()
      .set(authRedisKeys.refresh(input.tokenId), JSON.stringify(session), 'EX', input.ttlSeconds)
      .sadd(authRedisKeys.refreshUser(input.userId), input.tokenId)
      .expire(authRedisKeys.refreshUser(input.userId), input.ttlSeconds)
      .exec();
  }

  async consume(tokenId: string): Promise<ConsumeRefreshTokenResult> {
    const raw = await this.redis.client.getdel(authRedisKeys.refresh(tokenId));

    if (raw !== null) {
      const parsed = refreshSessionSchema.safeParse(JSON.parse(raw));

      if (!parsed.success) {
        return { status: 'missing' };
      }

      const session = parsed.data;
      const ttlSeconds = Math.max(
        1,
        Math.ceil((session.expiresAt - Date.now()) / MILLISECONDS_PER_SECOND),
      );

      await this.redis.client
        .multi()
        .srem(authRedisKeys.refreshUser(session.userId), tokenId)
        .set(authRedisKeys.refreshUsed(tokenId), '1', 'EX', ttlSeconds)
        .exec();

      return { session, status: 'ok' };
    }

    const reused = await this.redis.client.exists(authRedisKeys.refreshUsed(tokenId));

    return reused === 1 ? { status: 'reused' } : { status: 'missing' };
  }

  async revoke(userId: string, tokenId: string): Promise<void> {
    await this.redis.client
      .multi()
      .del(authRedisKeys.refresh(tokenId))
      .srem(authRedisKeys.refreshUser(userId), tokenId)
      .exec();
  }

  async revokeAllForUser(userId: string): Promise<number> {
    const tokenIds = await this.redis.client.smembers(authRedisKeys.refreshUser(userId));

    if (tokenIds.length === 0) {
      return 0;
    }

    const pipeline = this.redis.client.multi();

    for (const tokenId of tokenIds) {
      pipeline.del(authRedisKeys.refresh(tokenId));
    }

    pipeline.del(authRedisKeys.refreshUser(userId));
    await pipeline.exec();

    return tokenIds.length;
  }

  async denyAccessToken(tokenId: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) {
      return;
    }

    await this.redis.client.set(authRedisKeys.accessDenied(tokenId), '1', 'EX', ttlSeconds);
  }

  async isAccessTokenDenied(tokenId: string): Promise<boolean> {
    return (await this.redis.client.exists(authRedisKeys.accessDenied(tokenId))) === 1;
  }

  async revokeAccessTokensForUser(userId: string, ttlSeconds: number): Promise<void> {
    await this.redis.client.set(
      authRedisKeys.revokedAfter(userId),
      Date.now().toString(),
      'EX',
      ttlSeconds,
    );
  }

  async getAccessTokensRevokedAfter(userId: string): Promise<number | null> {
    const value = await this.redis.client.get(authRedisKeys.revokedAfter(userId));

    return value === null ? null : Number(value);
  }
}
