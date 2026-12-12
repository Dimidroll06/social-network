/* eslint-disable unicorn/no-null */
/* eslint-disable typescript/unbound-method */
import { toAuthPrincipal } from '@social-network/auth';
import {
  type AccessTokenClaims,
  type AuditPage,
  PERMISSIONS,
  ROLE_CODES,
} from '@social-network/contracts';
import { PERMISSIONS_KEY } from '../auth/permissions.decorator';
import { AdminController } from './admin.controller';
import type { AdminRpcService } from './admin-rpc.service';

const roleId = '019a8f5c-0000-7000-8000-000000000030';
const userId = '019a8f5c-0000-7000-8000-000000000040';

const claims: AccessTokenClaims = {
  aud: 'social-network-api',
  email: 'admin@example.com',
  exp: 1_800_000_000,
  iat: 1_799_999_100,
  iss: 'social-network',
  jti: '019a8f5c-0000-7000-8000-000000000001',
  permissions: [PERMISSIONS.AdminManage],
  roles: [ROLE_CODES.Admin],
  sid: '019a8f5c-0000-7000-8000-000000000002',
  sub: userId,
  type: 'access',
  username: 'admin',
};

const auth = { principal: toAuthPrincipal(claims) };

const auditPage: AuditPage = { items: [], nextCursor: null };

function createController(): {
  controller: AdminController;
  rpc: jest.Mocked<AdminRpcService>;
} {
  const rpc = {
    createRole: jest.fn(),
    deleteRole: jest.fn(),
    getUserRoles: jest.fn(),
    listAudit: jest.fn(),
    listPermissions: jest.fn(),
    listRoles: jest.fn(),
    reconcileFollowCounters: jest.fn(),
    reconcileLikeCounters: jest.fn(),
    setUserRoles: jest.fn(),
    updateRole: jest.fn(),
  } as unknown as jest.Mocked<AdminRpcService>;

  return { controller: new AdminController(rpc), rpc };
}

describe('AdminController', () => {
  it('requires admin:manage on the controller', () => {
    expect.hasAssertions();

    expect(Reflect.getMetadata(PERMISSIONS_KEY, AdminController)).toStrictEqual({
      mode: 'all',
      permissions: [PERMISSIONS.AdminManage],
    });
  });

  it('lists roles with the auth context', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.listRoles(claims);

    expect(rpc.listRoles).toHaveBeenCalledWith({ auth });
  });

  it('passes role fields and the auth context to createRole', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();
    const body = {
      code: 'moderator',
      description: null,
      name: 'Moderator',
      permissions: [PERMISSIONS.PostRead],
    };

    await controller.createRole(claims, body);

    expect(rpc.createRole).toHaveBeenCalledWith({ ...body, auth });
  });

  it('passes the role id to updateRole and deleteRole', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.updateRole(claims, roleId, { name: 'Renamed' });
    await controller.deleteRole(claims, roleId);

    expect(rpc.updateRole).toHaveBeenCalledWith({ auth, name: 'Renamed', roleId });
    expect(rpc.deleteRole).toHaveBeenCalledWith({ auth, roleId });
  });

  it('lists permissions with the auth context', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.listPermissions(claims);

    expect(rpc.listPermissions).toHaveBeenCalledWith({ auth });
  });

  it('reads and replaces user roles', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();

    await controller.getUserRoles(claims, userId);
    await controller.setUserRoles(claims, userId, { roleCodes: [ROLE_CODES.Admin] });

    expect(rpc.getUserRoles).toHaveBeenCalledWith({ auth, userId });
    expect(rpc.setUserRoles).toHaveBeenCalledWith({
      auth,
      roleCodes: [ROLE_CODES.Admin],
      userId,
    });
  });

  it('passes audit filters and the auth context to listAudit', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();
    rpc.listAudit.mockResolvedValue(auditPage);

    const result = await controller.listAudit(claims, { limit: 20, targetType: 'role' });

    expect(rpc.listAudit).toHaveBeenCalledWith({ auth, limit: 20, targetType: 'role' });
    expect(result).toStrictEqual(auditPage);
  });

  it('runs both counter reconciliations through the admin RPC service', async () => {
    expect.hasAssertions();

    const { controller, rpc } = createController();
    rpc.reconcileFollowCounters.mockResolvedValue({ updated: 3 });
    rpc.reconcileLikeCounters.mockResolvedValue({ updated: 5 });

    await expect(controller.reconcileFollowCounters(claims)).resolves.toStrictEqual({
      updated: 3,
    });
    await expect(controller.reconcileLikeCounters(claims)).resolves.toStrictEqual({
      updated: 5,
    });

    expect(rpc.reconcileFollowCounters).toHaveBeenCalledWith({ auth });
    expect(rpc.reconcileLikeCounters).toHaveBeenCalledWith({ auth });
  });
});
