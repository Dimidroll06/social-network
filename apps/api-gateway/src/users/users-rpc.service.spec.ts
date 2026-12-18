/* eslint-disable eslint/id-length, eslint/no-magic-numbers, unicorn/no-null */
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import { PERMISSIONS, ROLE_CODES, UsersPatterns } from '@social-network/contracts';
import { of, throwError } from 'rxjs';
import { UsersRpcService } from './users-rpc.service';

const auth = {
  principal: {
    permissions: [PERMISSIONS.ProfileRead],
    roles: [ROLE_CODES.User],
    sessionId: '019a8f5c-0000-7000-8000-000000000001',
    tokenId: '019a8f5c-0000-7000-8000-000000000002',
    userId: '019a8f5c-0000-7000-8000-000000000003',
  },
};

function createService(send: jest.Mock): UsersRpcService {
  return new UsersRpcService({ send } as unknown as ClientProxy);
}

function sentPayload(send: jest.Mock): { pattern: unknown; payload: unknown } {
  const [pattern, envelope] = send.mock.calls[0] as [unknown, { payload: unknown }];

  return { pattern, payload: envelope.payload };
}

describe('UsersRpcService', () => {
  it('returns the RPC payload on success', async () => {
    expect.hasAssertions();

    const data = { items: [], nextCursor: null };
    const service = createService(jest.fn(() => of({ data, ok: true })));

    await expect(service.search({ auth, limit: 20, q: 'ali' })).resolves.toStrictEqual(data);
  });

  it('maps RPC failures to HTTP exceptions', async () => {
    expect.hasAssertions();

    const service = createService(
      jest.fn(() =>
        of({ error: { code: 'users.not_found', message: 'User is not found' }, ok: false }),
      ),
    );

    await expect(service.getProfile({ auth, username: 'missing' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reports an unavailable users service', async () => {
    expect.hasAssertions();

    const service = createService(jest.fn(() => throwError(() => new Error('timeout'))));

    await expect(service.me({ auth })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('uses the users patterns', async () => {
    expect.hasAssertions();

    const send = jest.fn(() => of({ data: { items: [], nextCursor: null }, ok: true }));
    const service = createService(send);

    await service.followers({ auth, limit: 20, username: 'alice' });

    expect(sentPayload(send)).toStrictEqual({
      pattern: UsersPatterns.FollowersList,
      payload: { auth, limit: 20, username: 'alice' },
    });
  });

  it('requests user summaries with the viewer id', async () => {
    expect.hasAssertions();

    const send = jest.fn(() => of({ data: { items: [] }, ok: true }));
    const service = createService(send);

    await service.summaries({
      ids: ['019a8f5c-0000-7000-8000-000000000010'],
      viewerId: '019a8f5c-0000-7000-8000-000000000003',
    });

    expect(sentPayload(send)).toStrictEqual({
      pattern: UsersPatterns.Summaries,
      payload: {
        ids: ['019a8f5c-0000-7000-8000-000000000010'],
        viewerId: '019a8f5c-0000-7000-8000-000000000003',
      },
    });
  });
});
