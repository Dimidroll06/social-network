/* eslint-disable eslint/no-magic-numbers */
import type { ClientProxy } from '@nestjs/microservices';
import { of, throwError } from 'rxjs';
import { ResilientRpcClient, RpcUnavailableError } from './resilient-rpc-client.js';

function createClient(): { client: ClientProxy; send: jest.Mock } {
  const send = jest.fn();

  return { client: { send } as unknown as ClientProxy, send };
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
});
