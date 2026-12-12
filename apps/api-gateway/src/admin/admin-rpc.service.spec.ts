import { ServiceUnavailableException } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import {
  AuthPatterns,
  PERMISSIONS,
  PostsPatterns,
  ROLE_CODES,
  UsersPatterns,
} from '@social-network/contracts';
import { of, throwError } from 'rxjs';
import { AdminRpcService } from './admin-rpc.service';

const auth = {
  principal: {
    permissions: [PERMISSIONS.AdminManage],
    roles: [ROLE_CODES.Admin],
    sessionId: '019a8f5c-0000-7000-8000-000000000001',
    tokenId: '019a8f5c-0000-7000-8000-000000000002',
    userId: '019a8f5c-0000-7000-8000-000000000003',
  },
};

function client(send: jest.Mock): ClientProxy {
  return { send } as unknown as ClientProxy;
}

describe('AdminRpcService', () => {
  it('uses the auth patterns for roles', async () => {
    expect.hasAssertions();

    const send = jest.fn(() => of({ data: { items: [] }, ok: true }));
    const service = new AdminRpcService(client(send), client(jest.fn()), client(jest.fn()));

    await service.listRoles({ auth });

    expect(send).toHaveBeenCalledWith(AuthPatterns.RolesList, { auth });
  });

  it('maps usersUpdated to updated for follow counters', async () => {
    expect.hasAssertions();

    const send = jest.fn(() => of({ data: { usersUpdated: 4 }, ok: true }));
    const service = new AdminRpcService(client(jest.fn()), client(send), client(jest.fn()));

    await expect(service.reconcileFollowCounters({ auth })).resolves.toStrictEqual({ updated: 4 });
    expect(send).toHaveBeenCalledWith(UsersPatterns.MaintenanceReconcileCounters, { auth });
  });

  it('maps postsUpdated to updated for like counters', async () => {
    expect.hasAssertions();

    const send = jest.fn(() => of({ data: { postsUpdated: 7 }, ok: true }));
    const service = new AdminRpcService(client(jest.fn()), client(jest.fn()), client(send));

    await expect(service.reconcileLikeCounters({ auth })).resolves.toStrictEqual({ updated: 7 });
    expect(send).toHaveBeenCalledWith(PostsPatterns.ReconcileLikeCounts, { auth });
  });

  it('maps an unavailable maintenance service to service_unavailable', async () => {
    expect.hasAssertions();

    const service = new AdminRpcService(
      client(jest.fn()),
      client(jest.fn(() => throwError(() => new Error('timeout')))),
      client(jest.fn()),
    );

    await expect(service.reconcileFollowCounters({ auth })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
