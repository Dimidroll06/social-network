/* eslint-disable eslint/no-magic-numbers, typescript/unbound-method, unicorn/no-null */
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { lastValueFrom, Observable, of, throwError } from 'rxjs';
import { RedisRpcIdempotencyStore } from './redis-rpc-idempotency.store.js';
import { getRpcRequestContext } from './rpc-context.js';
import { RpcDeadlineInterceptor } from './rpc-deadline.interceptor.js';
import { RpcEnvelopePipe } from './rpc-envelope.pipe.js';
import type { RpcIdempotencyStore } from './rpc-idempotency.store.js';
import { RPC_ENVELOPE_VERSION, type RpcEnvelope } from './rpc-protocol.js';
import { RpcServerInterceptor } from './rpc-server.interceptor.js';

const PATTERN = 'posts.create';
const REQUEST_ID = 'request-1';
const DONE_TTL_MS = 5000;
const IN_PROGRESS_TTL_MS = 1000;

function envelope(deadlineAt = Date.now() + 1000): RpcEnvelope<{ text: string }> {
  return {
    __rpc: RPC_ENVELOPE_VERSION,
    meta: { attempt: 0, deadlineAt, requestId: REQUEST_ID },
    payload: { text: 'hello' },
  };
}

function createRpcContext(data: unknown): {
  channel: { ack: jest.Mock; nack: jest.Mock };
  context: ExecutionContext;
} {
  const channel = { ack: jest.fn(), nack: jest.fn() };
  const rmqContext = {
    getChannelRef: () => channel,
    getMessage: () => ({}),
    getPattern: () => PATTERN,
  };
  const context = {
    getHandler: () => ({ name: 'create' }),
    getType: () => 'rpc',
    switchToRpc: () => ({ getContext: () => rmqContext, getData: () => data }),
  } as unknown as ExecutionContext;

  return { channel, context };
}

function createStore(): jest.Mocked<RpcIdempotencyStore> {
  return {
    acquire: jest.fn(),
    complete: jest.fn(),
    release: jest.fn(),
  };
}

function createHandler(result: unknown): jest.Mocked<CallHandler> {
  return { handle: jest.fn(() => of(result)) };
}

describe('RpcEnvelopePipe', () => {
  it('unwraps envelopes and leaves raw payloads untouched', () => {
    expect.hasAssertions();

    const pipe = new RpcEnvelopePipe();
    const value = envelope();

    expect(pipe.transform(value)).toStrictEqual({ text: 'hello' });
    expect(pipe.transform({ raw: true })).toStrictEqual({ raw: true });
  });
});

describe('RpcServerInterceptor', () => {
  it('returns the saved result for a completed duplicate without running the handler', async () => {
    expect.hasAssertions();

    const store = createStore();
    store.acquire.mockResolvedValue({ result: { ok: true }, status: 'done' });
    const interceptor = new RpcServerInterceptor(store, {
      doneTtlMs: DONE_TTL_MS,
      inProgressTtlMs: IN_PROGRESS_TTL_MS,
    });
    const { channel, context } = createRpcContext(envelope());
    const next = createHandler({ ok: true });

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      ok: true,
    });
    expect(next.handle).not.toHaveBeenCalled();
    expect(channel.ack).toHaveBeenCalledTimes(1);
  });

  it('returns request_in_progress for a concurrent duplicate', async () => {
    expect.hasAssertions();

    const store = createStore();
    store.acquire.mockResolvedValue({ status: 'in_progress' });
    const interceptor = new RpcServerInterceptor(store, {});
    const { context } = createRpcContext(envelope());
    const next = createHandler({ ok: true });

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      error: { code: 'request_in_progress', message: 'RPC request is already in progress' },
      ok: false,
    });
    expect(next.handle).not.toHaveBeenCalled();
  });

  it('runs the handler once, saves the result and carries the deadline context', async () => {
    expect.hasAssertions();

    const store = createStore();
    store.acquire.mockResolvedValue({ status: 'acquired' });
    const interceptor = new RpcServerInterceptor(store, {
      doneTtlMs: DONE_TTL_MS,
      inProgressTtlMs: IN_PROGRESS_TTL_MS,
    });
    const request = envelope();
    const { channel, context } = createRpcContext(request);
    let seenDeadline: number | undefined;
    const next = {
      handle: jest.fn(
        () =>
          new Observable((subscriber) => {
            seenDeadline = getRpcRequestContext()?.deadlineAt;
            subscriber.next({ ok: true });
            subscriber.complete();
          }),
      ),
    };

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      ok: true,
    });
    expect(store.acquire).toHaveBeenCalledWith(
      `rpc:idempotency:${PATTERN}:${REQUEST_ID}`,
      IN_PROGRESS_TTL_MS,
    );
    expect(store.complete).toHaveBeenCalledWith(
      `rpc:idempotency:${PATTERN}:${REQUEST_ID}`,
      { ok: true },
      DONE_TTL_MS,
    );
    expect(seenDeadline).toBe(request.meta.deadlineAt);
    expect(channel.ack).toHaveBeenCalledTimes(1);
  });

  it('releases the key and nacks when the handler fails', async () => {
    expect.hasAssertions();

    const store = createStore();
    store.acquire.mockResolvedValue({ status: 'acquired' });
    const interceptor = new RpcServerInterceptor(store, {});
    const { channel, context } = createRpcContext(envelope());
    const error = new Error('boom');
    const next: CallHandler = { handle: () => throwError(() => error) };

    await expect(lastValueFrom(interceptor.intercept(context, next))).rejects.toBe(error);
    expect(store.release).toHaveBeenCalledWith(`rpc:idempotency:${PATTERN}:${REQUEST_ID}`);
    expect(channel.nack).toHaveBeenCalledWith({}, false, false);
  });

  it('rejects expired requests before touching the store or handler', async () => {
    expect.hasAssertions();

    const store = createStore();
    const interceptor = new RpcServerInterceptor(store, {});
    const { context } = createRpcContext(envelope(Date.now() - 1));
    const next = createHandler({ ok: true });

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      error: { code: 'deadline_exceeded', message: 'RPC request deadline exceeded' },
      ok: false,
    });
    expect(store.acquire).not.toHaveBeenCalled();
    expect(next.handle).not.toHaveBeenCalled();
  });

  it('fails closed when the idempotency store is unavailable', async () => {
    expect.hasAssertions();

    const store = createStore();
    store.acquire.mockRejectedValue(new Error('redis down'));
    const interceptor = new RpcServerInterceptor(store, {});
    const { context } = createRpcContext(envelope());
    const next = createHandler({ ok: true });

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      error: { code: 'service_unavailable', message: 'RPC idempotency store is unavailable' },
      ok: false,
    });
    expect(next.handle).not.toHaveBeenCalled();
  });

  it('keeps raw legacy payloads working and acknowledged', async () => {
    expect.hasAssertions();

    const store = createStore();
    const interceptor = new RpcServerInterceptor(store, {});
    const { channel, context } = createRpcContext({ raw: true });
    const next = createHandler({ ok: true });

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toStrictEqual({
      ok: true,
    });
    expect(store.acquire).not.toHaveBeenCalled();
    expect(channel.ack).toHaveBeenCalledTimes(1);
  });
});

function createRedisHarness(): {
  redis: { del: jest.Mock; eval: jest.Mock; set: jest.Mock };
  store: RedisRpcIdempotencyStore;
} {
  const redis = { del: jest.fn(), eval: jest.fn(), set: jest.fn() };

  return {
    redis,
    store: new RedisRpcIdempotencyStore(redis as unknown as Redis),
  };
}

describe('RedisRpcIdempotencyStore', () => {
  it('maps a missing key to acquired and existing states to done or in_progress', async () => {
    expect.hasAssertions();

    const { redis, store } = createRedisHarness();
    redis.eval.mockResolvedValueOnce(null);
    await expect(store.acquire('key', 10)).resolves.toStrictEqual({ status: 'acquired' });

    redis.eval.mockResolvedValueOnce(JSON.stringify({ status: 'in_progress' }));
    await expect(store.acquire('key', 10)).resolves.toStrictEqual({ status: 'in_progress' });

    redis.eval.mockResolvedValueOnce(JSON.stringify({ result: { ok: true }, status: 'done' }));
    await expect(store.acquire('key', 10)).resolves.toStrictEqual({
      result: { ok: true },
      status: 'done',
    });
  });

  it('persists completed results with TTL and releases failed keys', async () => {
    expect.hasAssertions();

    const { redis, store } = createRedisHarness();

    await store.complete('key', { ok: true }, 500);
    expect(redis.set).toHaveBeenCalledWith(
      'key',
      JSON.stringify({ result: { ok: true }, status: 'done' }),
      'PX',
      500,
    );

    await store.release('key');
    expect(redis.del).toHaveBeenCalledWith('key');
  });
});

describe('RpcDeadlineInterceptor', () => {
  it('runs HTTP handlers inside a context with a deadline', async () => {
    expect.hasAssertions();

    const interceptor = new RpcDeadlineInterceptor(500);
    const context = { getType: () => 'http' } as unknown as ExecutionContext;
    let seenDeadline: number | undefined;
    const next: CallHandler = {
      handle: () =>
        new Observable((subscriber) => {
          seenDeadline = getRpcRequestContext()?.deadlineAt;
          subscriber.next('ok');
          subscriber.complete();
        }),
    };

    await expect(lastValueFrom(interceptor.intercept(context, next))).resolves.toBe('ok');
    expect(seenDeadline).toBeGreaterThan(Date.now());
  });
});
