/* eslint-disable eslint/max-lines, eslint/no-magic-numbers, promise/prefer-await-to-callbacks, typescript/no-unsafe-assignment, typescript/no-unsafe-member-access, unicorn/no-null */
import { AUTH_ERROR_CODES } from '@social-network/contracts';
import { Prisma } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { RbacError, RbacRepository } from './rbac.repository';

const actorId = '019a8f5c-0000-7000-8000-000000000001';
const userId = '019a8f5c-0000-7000-8000-000000000002';
const roleId = '019a8f5c-0000-7000-8000-000000000004';
const userRoleId = '019a8f5c-0000-7000-8000-000000000006';
const permissionId = '019a8f5c-0000-7000-8000-000000000007';
const auditId = '019a8f5c-0000-7000-8000-000000000008';

const createdAt = new Date('2026-12-12T10:00:00.000Z');
const updatedAt = new Date('2026-12-12T11:00:00.000Z');

function roleRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    code: 'editor',
    createdAt,
    description: 'Content editor',
    id: roleId,
    isSystem: false,
    name: 'Editor',
    permissions: [{ permission: { code: 'post:read' } }, { permission: { code: 'post:create' } }],
    updatedAt,
    ...overrides,
  };
}

function auditRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    action: 'role.update',
    actorId,
    after: { name: 'Editor' },
    before: { name: 'Old editor' },
    createdAt,
    id: auditId,
    targetId: roleId,
    targetType: 'role',
    ...overrides,
  };
}

interface PrismaMock {
  $transaction: jest.Mock;
  permission: { findMany: jest.Mock };
  role: {
    create: jest.Mock;
    delete: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
  };
  roleAudit: { create: jest.Mock; findMany: jest.Mock };
  rolePermission: { createMany: jest.Mock; deleteMany: jest.Mock };
  userRole: {
    count: jest.Mock;
    createMany: jest.Mock;
    deleteMany: jest.Mock;
    findMany: jest.Mock;
  };
}

function createHarness(): { prisma: PrismaMock; repo: RbacRepository } {
  const prisma: PrismaMock = {
    $transaction: jest.fn(),
    permission: { findMany: jest.fn() },
    role: {
      create: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    roleAudit: { create: jest.fn(), findMany: jest.fn() },
    rolePermission: { createMany: jest.fn(), deleteMany: jest.fn() },
    userRole: {
      count: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn(),
    },
  };

  prisma.$transaction.mockImplementation((callback: (client: PrismaMock) => unknown) =>
    callback(prisma),
  );

  return {
    prisma,
    repo: new RbacRepository(prisma as unknown as PrismaService),
  };
}

describe('RbacRepository', () => {
  describe('listRoles', () => {
    it('returns roles with deterministically sorted permissions', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findMany.mockResolvedValue([roleRow()]);

      const roles = await repo.listRoles();

      expect(prisma.role.findMany).toHaveBeenCalledWith({
        include: {
          permissions: { include: { permission: true } },
        },
        orderBy: { code: 'asc' },
      });
      expect(roles).toStrictEqual([
        {
          code: 'editor',
          createdAt,
          description: 'Content editor',
          id: roleId,
          isSystem: false,
          name: 'Editor',
          permissions: ['post:create', 'post:read'],
          updatedAt,
        },
      ]);
    });
  });

  describe('createRole', () => {
    it('creates the role and permissions in a transaction and writes an audit row', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.permission.findMany.mockResolvedValue([{ code: 'post:read', id: permissionId }]);
      prisma.role.create.mockResolvedValue(
        roleRow({ permissions: [{ permission: { code: 'post:read' } }] }),
      );

      const role = await repo.createRole({
        actorId,
        code: 'editor',
        description: 'Content editor',
        name: 'Editor',
        permissions: ['post:read'],
      });

      expect(role.permissions).toStrictEqual(['post:read']);
      expect(prisma.role.create).toHaveBeenCalledWith({
        data: {
          code: 'editor',
          description: 'Content editor',
          name: 'Editor',
          permissions: { create: [{ permissionId }] },
        },
        include: { permissions: { include: { permission: true } } },
      });
      expect(prisma.roleAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'role.create',
          actorId,
          before: Prisma.DbNull,
          targetId: roleId,
          targetType: 'role',
        }),
      });
      expect(prisma.roleAudit.create.mock.calls[0]?.[0]).toStrictEqual({
        data: {
          action: 'role.create',
          actorId,
          after: expect.objectContaining({
            code: 'editor',
            permissions: ['post:read'],
          }),
          before: Prisma.DbNull,
          targetId: roleId,
          targetType: 'role',
        },
      });
    });

    it('rejects unknown permission codes', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.permission.findMany.mockResolvedValue([]);

      await expect(
        repo.createRole({
          actorId,
          code: 'editor',
          name: 'Editor',
          permissions: ['missing:permission'],
        }),
      ).rejects.toMatchObject({ code: 'bad_request' });
      expect(prisma.role.create).not.toHaveBeenCalled();
    });
  });

  describe('updateRole', () => {
    it('replaces permissions and audits before and after snapshots', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findUnique.mockResolvedValue(roleRow());
      prisma.permission.findMany.mockResolvedValue([{ code: 'post:like', id: permissionId }]);
      prisma.role.update.mockResolvedValue(
        roleRow({
          name: 'Senior editor',
          permissions: [{ permission: { code: 'post:like' } }],
        }),
      );

      const role = await repo.updateRole({
        actorId,
        name: 'Senior editor',
        permissions: ['post:like'],
        roleId,
      });

      expect(role.name).toBe('Senior editor');
      expect(prisma.rolePermission.deleteMany).toHaveBeenCalledWith({ where: { roleId } });
      expect(prisma.rolePermission.createMany).toHaveBeenCalledWith({
        data: [{ permissionId, roleId }],
      });
      expect(prisma.roleAudit.create).toHaveBeenCalledWith({
        data: {
          action: 'role.update',
          actorId,
          after: expect.objectContaining({
            name: 'Senior editor',
            permissions: ['post:like'],
          }),
          before: expect.objectContaining({
            name: 'Editor',
            permissions: ['post:create', 'post:read'],
          }),
          targetId: roleId,
          targetType: 'role',
        },
      });
    });

    it('rejects an unknown role', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findUnique.mockResolvedValue(null);

      await expect(repo.updateRole({ actorId, name: 'Editor', roleId })).rejects.toMatchObject({
        code: AUTH_ERROR_CODES.RoleNotFound,
      });
    });
  });

  describe('deleteRole', () => {
    it('rejects deleting a system role', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findUnique.mockResolvedValue(roleRow({ isSystem: true }));

      await expect(repo.deleteRole(roleId, actorId)).rejects.toBeInstanceOf(RbacError);
      await expect(repo.deleteRole(roleId, actorId)).rejects.toMatchObject({
        code: AUTH_ERROR_CODES.SystemRole,
      });
      expect(prisma.role.delete).not.toHaveBeenCalled();
      expect(prisma.roleAudit.create).not.toHaveBeenCalled();
    });

    it('deletes a custom role and writes an audit row', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findUnique.mockResolvedValue(roleRow());

      await repo.deleteRole(roleId, actorId);

      expect(prisma.role.delete).toHaveBeenCalledWith({ where: { id: roleId } });
      expect(prisma.roleAudit.create).toHaveBeenCalledWith({
        data: {
          action: 'role.delete',
          actorId,
          after: Prisma.DbNull,
          before: expect.objectContaining({ code: 'editor' }),
          targetId: roleId,
          targetType: 'role',
        },
      });
    });
  });

  describe('setUserRoles', () => {
    it('rejects unknown role codes without changing assignments', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findMany.mockResolvedValue([{ code: 'user', id: userRoleId }]);

      await expect(repo.setUserRoles(userId, ['user', 'missing'], actorId)).rejects.toMatchObject({
        code: AUTH_ERROR_CODES.RoleNotFound,
      });
      expect(prisma.userRole.deleteMany).not.toHaveBeenCalled();
      expect(prisma.roleAudit.create).not.toHaveBeenCalled();
    });

    it('rejects removing the last admin', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findMany.mockResolvedValue([{ code: 'user', id: userRoleId }]);
      prisma.userRole.findMany.mockResolvedValue([{ role: { code: 'admin' } }]);
      prisma.userRole.count.mockResolvedValue(0);

      await expect(repo.setUserRoles(userId, ['user'], actorId)).rejects.toMatchObject({
        code: AUTH_ERROR_CODES.LastAdmin,
      });
      expect(prisma.userRole.deleteMany).not.toHaveBeenCalled();
    });

    it('replaces user roles and audits the change', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.role.findMany.mockResolvedValue([{ code: 'user', id: userRoleId }]);
      prisma.userRole.findMany.mockResolvedValue([{ role: { code: 'admin' } }]);
      prisma.userRole.count.mockResolvedValue(1);

      const roles = await repo.setUserRoles(userId, ['user'], actorId);

      expect(roles).toStrictEqual(['user']);
      expect(prisma.userRole.deleteMany).toHaveBeenCalledWith({ where: { userId } });
      expect(prisma.userRole.createMany).toHaveBeenCalledWith({
        data: [{ roleId: userRoleId, userId }],
      });
      expect(prisma.roleAudit.create).toHaveBeenCalledWith({
        data: {
          action: 'user.roles.set',
          actorId,
          after: { roles: ['user'] },
          before: { roles: ['admin'] },
          targetId: userId,
          targetType: 'user',
        },
      });
    });

    it('allows clearing roles when the user is not an admin', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.userRole.findMany.mockResolvedValue([{ role: { code: 'user' } }]);

      const roles = await repo.setUserRoles(userId, [], actorId);

      expect(roles).toStrictEqual([]);
      expect(prisma.role.findMany).not.toHaveBeenCalled();
      expect(prisma.userRole.createMany).not.toHaveBeenCalled();
      expect(prisma.roleAudit.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          after: { roles: [] },
          before: { roles: ['user'] },
          targetId: userId,
          targetType: 'user',
        }),
      });
    });
  });

  describe('listAudit', () => {
    it('paginates by cursor and applies target filters', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      const rows = [
        auditRow({ id: '019a8f5c-0000-7000-8000-000000000011' }),
        auditRow({ id: '019a8f5c-0000-7000-8000-000000000012' }),
        auditRow({ id: '019a8f5c-0000-7000-8000-000000000013' }),
      ];
      prisma.roleAudit.findMany.mockResolvedValue(rows);

      const page = await repo.listAudit({
        cursor: auditId,
        limit: 2,
        targetId: userId,
        targetType: 'user',
      });

      expect(prisma.roleAudit.findMany).toHaveBeenCalledWith({
        cursor: { id: auditId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 1,
        take: 3,
        where: { targetId: userId, targetType: 'user' },
      });
      expect(page.items).toHaveLength(2);
      expect(page.nextCursor).toBe('019a8f5c-0000-7000-8000-000000000012');
    });

    it('returns a null cursor when there are no more rows', async () => {
      expect.hasAssertions();

      const { prisma, repo } = createHarness();
      prisma.roleAudit.findMany.mockResolvedValue([auditRow()]);

      const page = await repo.listAudit({ limit: 20 });

      expect(page.items).toHaveLength(1);
      expect(page.nextCursor).toBeNull();
      expect(prisma.roleAudit.findMany).toHaveBeenCalledWith({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 21,
        where: {},
      });
    });
  });
});
