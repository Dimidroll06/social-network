/* eslint-disable eslint/no-magic-numbers */
import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { Redis } from 'ioredis';
import {
  RPC_REDIS_CLIENT,
  type RpcIdempotencyAcquireResult,
  type RpcIdempotencyStore,
} from './rpc-idempotency.store.js';

const IN_PROGRESS_STATE = JSON.stringify({ status: 'in_progress' });
const ACQUIRE_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if current then return current end
redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
return false
`;

function parseJsonState(value: unknown): RpcIdempotencyAcquireResult {
  if (typeof value !== 'object' || value === null) {
    return { status: 'in_progress' };
  }

  const state = value as { result?: unknown; status?: unknown };

  if (state.status === 'done') {
    return { result: state.result, status: 'done' };
  }

  return { status: 'in_progress' };
}

function parseState(raw: string): RpcIdempotencyAcquireResult {
  try {
    return parseJsonState(JSON.parse(raw));
  } catch {
    return { status: 'in_progress' };
  }
}

@Injectable()
export class RedisRpcIdempotencyStore
  implements RpcIdempotencyStore, OnModuleInit, OnModuleDestroy
{
  constructor(@Inject(RPC_REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleInit(): Promise<void> {
    await this.redis.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }

  async acquire(key: string, inProgressTtlMs: number): Promise<RpcIdempotencyAcquireResult> {
    const existing: unknown = await this.redis.eval(
      ACQUIRE_SCRIPT,
      1,
      key,
      IN_PROGRESS_STATE,
      String(inProgressTtlMs),
    );

    if (existing === null) {
      return { status: 'acquired' };
    }

    if (typeof existing !== 'string') {
      throw new TypeError('Unexpected idempotency store response');
    }

    return parseState(existing);
  }

  async complete(key: string, result: unknown, doneTtlMs: number): Promise<void> {
    const state = JSON.stringify({ result, status: 'done' });

    await this.redis.set(key, state, 'PX', doneTtlMs);
  }

  async release(key: string): Promise<void> {
    await this.redis.del(key);
  }
}
