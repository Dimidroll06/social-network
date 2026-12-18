/* eslint-disable eslint/no-magic-numbers, jest/prefer-ending-with-an-expect, promise/prefer-await-to-callbacks, promise/prefer-await-to-then, typescript/no-unsafe-member-access */
import type { ClientProxy } from '@nestjs/microservices';
import { NEVER, of, throwError } from 'rxjs';
import { runWithRpcContext } from './rpc-context.js';
import { isRpcEnvelope, type RpcEnvelope } from './rpc-protocol.js';
import {
  ResilientRpcClient,
  RpcDeadlineExceededError,
  RpcUnavailableError,
} from './resilient-rpc-client.js';

function createClient(): { client: ClientProxy; send: jest.Mock } {
  const send = jest.fn();

  return { client: { send } as unknown as ClientProxy, send };
}

function envelopeFromCall(send: jest.Mock, index: number): RpcEnvelope {
  return send.mock.calls[index]?.[1] as RpcEnvelope;
}

describe('ResilientRpcClient', () => {
  it('returns the first successful response', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(of({ ok: true }));
    const rpc = new ResilientRpcClient(client, { serviceName: 'users-service' });

    await expect(rpc.send('users.ping', {})).resolves.toStrictEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('retries transport failures and returns a later success', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send
      .mockReturnValueOnce(throwError(() => new Error('connection lost')))
      .mockReturnValueOnce(of({ ok: true }));
    const rpc = new ResilientRpcClient(client, {
      retryAttempts: 1,
      retryDelayMs: 0,
      serviceName: 'users-service',
    });

    await expect(rpc.send('users.ping', {})).resolves.toStrictEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('throws a typed error after all attempts fail', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(throwError(() => new Error('connection lost')));
    const rpc = new ResilientRpcClient(client, {
      retryAttempts: 1,
      retryDelayMs: 0,
      serviceName: 'users-service',
    });

    await expect(rpc.send('users.ping', {})).rejects.toBeInstanceOf(RpcUnavailableError);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('opens the circuit after the failure threshold', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(throwError(() => new Error('connection lost')));
    const rpc = new ResilientRpcClient(client, {
      failureThreshold: 2,
      retryAttempts: 0,
      serviceName: 'users-service',
    });

    await expect(rpc.send('users.ping', {})).rejects.toBeInstanceOf(RpcUnavailableError);
    await expect(rpc.send('users.ping', {})).rejects.toBeInstanceOf(RpcUnavailableError);
    await expect(rpc.send('users.ping', {})).rejects.toBeInstanceOf(RpcUnavailableError);

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sends the same request id across retries with an incrementing attempt', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send
      .mockReturnValueOnce(throwError(() => new Error('connection lost')))
      .mockReturnValueOnce(of({ ok: true }));
    const rpc = new ResilientRpcClient(client, {
      retryAttempts: 1,
      retryDelayMs: 0,
      serviceName: 'users-service',
    });

    await rpc.send('users.ping', { id: 'one' });

    const first = envelopeFromCall(send, 0);
    const second = envelopeFromCall(send, 1);
    expect(isRpcEnvelope(first)).toBe(true);
    expect(first.meta.requestId).toBe(second.meta.requestId);
    expect(first.meta.attempt).toBe(0);
    expect(second.meta.attempt).toBe(1);
    expect(first.payload).toStrictEqual({ id: 'one' });
  });

  it('propagates the current deadline into the request envelope', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(of({ ok: true }));
    const rpc = new ResilientRpcClient(client, { serviceName: 'users-service' });
    const deadlineAt = Date.now() + 1000;

    await runWithRpcContext({ deadlineAt }, () => rpc.send('users.ping', {}));

    expect(envelopeFromCall(send, 0).meta.deadlineAt).toBe(deadlineAt);
  });

  it('fails immediately when the deadline has already passed', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    const rpc = new ResilientRpcClient(client, { serviceName: 'users-service' });

    await expect(rpc.send('users.ping', {}, { deadlineAt: Date.now() - 1 })).rejects.toBeInstanceOf(
      RpcDeadlineExceededError,
    );
    expect(send).not.toHaveBeenCalled();
  });

  it('caps the whole call by the remaining deadline', async () => {
    expect.hasAssertions();
    jest.useFakeTimers();

    try {
      const { client, send } = createClient();
      send.mockReturnValue(NEVER);
      const rpc = new ResilientRpcClient(client, { serviceName: 'users-service' });
      const result = rpc
        .send('users.ping', {}, { deadlineAt: Date.now() + 100 })
        .catch((error: unknown) => error);

      await jest.advanceTimersByTimeAsync(100);
      await expect(result).resolves.toBeInstanceOf(RpcDeadlineExceededError);
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not sleep through the deadline before retrying', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(throwError(() => new Error('connection lost')));
    const rpc = new ResilientRpcClient(client, {
      jitter: false,
      retryAttempts: 1,
      retryDelayMs: 1000,
      serviceName: 'users-service',
      timeoutMs: 100,
    });

    await expect(rpc.send('users.ping', {})).rejects.toBeInstanceOf(RpcUnavailableError);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('limits retries per send call', async () => {
    expect.hasAssertions();

    const { client, send } = createClient();
    send.mockReturnValue(throwError(() => new Error('connection lost')));
    const rpc = new ResilientRpcClient(client, {
      retryAttempts: 3,
      retryDelayMs: 0,
      serviceName: 'users-service',
    });

    await expect(rpc.send('users.ping', {}, { maxRetries: 1 })).rejects.toBeInstanceOf(
      RpcUnavailableError,
    );
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('uses exponential backoff with jitter', async () => {
    expect.hasAssertions();
    const delays: number[] = [];
    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
    const timeoutSpy = jest
      .spyOn(globalThis, 'setTimeout')
      .mockImplementation((handler, timeout) => {
        delays.push(Number(timeout));
        handler();

        return 0 as unknown as ReturnType<typeof setTimeout>;
      });

    try {
      const { client, send } = createClient();
      send
        .mockReturnValueOnce(throwError(() => new Error('first')))
        .mockReturnValueOnce(throwError(() => new Error('second')))
        .mockReturnValueOnce(of({ ok: true }));
      const rpc = new ResilientRpcClient(client, {
        jitter: true,
        maxRetryDelayMs: 300,
        retryAttempts: 2,
        retryDelayMs: 100,
        serviceName: 'users-service',
      });

      await expect(rpc.send('users.ping', {})).resolves.toStrictEqual({ ok: true });
      expect(delays).toStrictEqual([50, 100]);
    } finally {
      randomSpy.mockRestore();
      timeoutSpy.mockRestore();
    }
  });
});
