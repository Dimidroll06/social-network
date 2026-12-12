/* eslint-disable eslint/no-ternary, promise/avoid-new */
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { RmqAckInterceptor } from './rmq-ack.interceptor.js';

interface FakeRmq {
  getChannelRef: () => { ack: jest.Mock; nack: jest.Mock };
  getMessage: () => object;
}

function createContext(type: 'http' | 'rpc', rmq: FakeRmq): ExecutionContext {
  return {
    getType: () => type,
    switchToRpc: () => ({
      getContext: () => rmq,
    }),
  } as unknown as ExecutionContext;
}

function createHandler(value: unknown, error?: Error): CallHandler {
  return {
    handle: () => (error === undefined ? of(value) : throwError(() => error)),
  };
}

describe('RmqAckInterceptor', () => {
  it('acknowledges a successful delivery', async () => {
    expect.hasAssertions();

    const channel = { ack: jest.fn(), nack: jest.fn() };
    const message = {};
    const rmq = { getChannelRef: () => channel, getMessage: () => message };
    const interceptor = new RmqAckInterceptor();

    await new Promise<void>((resolve) => {
      interceptor.intercept(createContext('rpc', rmq), createHandler({ ok: true })).subscribe({
        complete: () => {
          resolve();
        },
      });
    });

    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('nacks a failed delivery', async () => {
    expect.hasAssertions();

    const channel = { ack: jest.fn(), nack: jest.fn() };
    const message = {};
    const rmq = { getChannelRef: () => channel, getMessage: () => message };
    const interceptor = new RmqAckInterceptor();

    await new Promise<void>((resolve) => {
      interceptor
        .intercept(createContext('rpc', rmq), createHandler(undefined, new Error('boom')))
        .subscribe({
          error: () => {
            resolve();
          },
        });
    });

    expect(channel.nack).toHaveBeenCalledWith(message, false, false);
    expect(channel.ack).not.toHaveBeenCalled();
  });

  it('ignores HTTP contexts', async () => {
    expect.hasAssertions();

    const channel = { ack: jest.fn(), nack: jest.fn() };
    const rmq = { getChannelRef: () => channel, getMessage: () => ({}) };
    const interceptor = new RmqAckInterceptor();

    await new Promise<void>((resolve) => {
      interceptor.intercept(createContext('http', rmq), createHandler({ ok: true })).subscribe({
        complete: () => {
          resolve();
        },
      });
    });

    expect(channel.ack).not.toHaveBeenCalled();
  });
});
