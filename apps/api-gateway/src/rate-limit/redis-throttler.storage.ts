/* eslint-disable eslint/max-lines-per-function, eslint/max-params, eslint/max-statements */
import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { Redis } from 'ioredis';
import { RedisService } from '../redis/redis.service';

const KEY_PREFIX = 'rate-limit:';
const BLOCK_KEY_PREFIX = 'rate-limit:block:';
const MILLISECONDS_PER_SECOND = 1000;
const NO_EXPIRY = 0;
const FIRST_HIT = 1;

interface ThrottlerStorageRecord {
  isBlocked: boolean;
  timeToBlockExpire: number;
  timeToExpire: number;
  totalHits: number;
}

/**
 * Redis-backed throttler storage. Reuses the application-wide `RedisService`
 * connection, so the connection lifecycle stays owned by the Redis module.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: RedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const { client } = this.redis;
    const bucketKey = `${KEY_PREFIX}${throttlerName}:${key}`;
    const blockKey = `${BLOCK_KEY_PREFIX}${throttlerName}:${key}`;

    const blockTtl = await client.pttl(blockKey);

    if (blockTtl > NO_EXPIRY) {
      return {
        isBlocked: true,
        timeToBlockExpire: this.toSeconds(blockTtl),
        timeToExpire: this.toSeconds(await client.pttl(bucketKey)),
        totalHits: await this.readCount(client, bucketKey),
      };
    }

    const totalHits = await client.incr(bucketKey);

    if (totalHits === FIRST_HIT) {
      await client.pexpire(bucketKey, ttl);
    }

    let timeToExpire = this.toSeconds(await client.pttl(bucketKey));

    if (timeToExpire <= NO_EXPIRY) {
      await client.pexpire(bucketKey, ttl);
      timeToExpire = this.toSeconds(ttl);
    }

    if (totalHits > limit) {
      let effectiveBlockDuration = ttl;

      if (blockDuration > NO_EXPIRY) {
        effectiveBlockDuration = blockDuration;
        await client.set(blockKey, String(totalHits), 'PX', blockDuration);
        await client.pexpire(bucketKey, blockDuration);
      }

      return {
        isBlocked: true,
        timeToBlockExpire: this.toSeconds(effectiveBlockDuration),
        timeToExpire,
        totalHits,
      };
    }

    return { isBlocked: false, timeToBlockExpire: NO_EXPIRY, timeToExpire, totalHits };
  }

  private async readCount(client: Redis, key: string): Promise<number> {
    const raw = await client.get(key);
    const count = Number(raw);

    if (Number.isFinite(count)) {
      return count;
    }

    return NO_EXPIRY;
  }

  private toSeconds(milliseconds: number): number {
    if (milliseconds <= NO_EXPIRY) {
      return NO_EXPIRY;
    }

    return Math.ceil(milliseconds / MILLISECONDS_PER_SECOND);
  }
}
