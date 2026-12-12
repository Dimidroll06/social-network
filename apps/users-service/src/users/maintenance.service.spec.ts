/* eslint-disable eslint/no-magic-numbers */
import { AUTH_ERROR_CODES, PERMISSIONS, ROLE_CODES } from '@social-network/contracts';
import { MaintenanceService } from './maintenance.service';
import type { UsersRepository } from './users.repository';

function authWith(permissions: string[]): {
  auth: {
    principal: {
      permissions: string[];
      roles: string[];
      sessionId: string;
      tokenId: string;
      userId: string;
    };
  };
} {
  return {
    auth: {
      principal: {
        permissions,
        roles: [ROLE_CODES.Admin],
        sessionId: '019a8f5c-0000-7000-8000-000000000001',
        tokenId: '019a8f5c-0000-7000-8000-000000000002',
        userId: '019a8f5c-0000-7000-8000-000000000003',
      },
    },
  };
}

describe('MaintenanceService', () => {
  it('reconciles counters for an admin', async () => {
    expect.hasAssertions();

    const reconcileCounters = jest.fn().mockResolvedValue(4);
    const service = new MaintenanceService({
      reconcileCounters,
    } as unknown as UsersRepository);

    await expect(
      service.reconcileCounters(authWith([PERMISSIONS.AdminManage])),
    ).resolves.toStrictEqual({
      data: { usersUpdated: 4 },
      ok: true,
    });
    expect(reconcileCounters).toHaveBeenCalledTimes(1);
  });

  it('rejects a principal without admin:manage', async () => {
    expect.hasAssertions();

    const reconcileCounters = jest.fn();
    const service = new MaintenanceService({
      reconcileCounters,
    } as unknown as UsersRepository);

    await expect(
      service.reconcileCounters(authWith([PERMISSIONS.ProfileRead])),
    ).resolves.toStrictEqual({
      error: { code: AUTH_ERROR_CODES.PermissionDenied, message: 'Permission denied' },
      ok: false,
    });
    expect(reconcileCounters).not.toHaveBeenCalled();
  });
});
