/* eslint-disable eslint/max-statements, eslint/no-magic-numbers, eslint/no-ternary, eslint/prefer-destructuring, import/exports-last, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { AUTH_ERROR_CODES } from '@social-network/contracts';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAdminNotRemoved,
  type AuditEntry,
  type Authorization,
  type PermissionView,
  RbacError,
  readUserRoleCodes,
  replaceUserRoles,
  resolvePermissionIds,
  resolveRoles,
  roleInclude,
  roleSnapshot,
  type RoleView,
  toAuditEntry,
  toAuthorization,
  toRoleView,
  writeAudit,
} from './rbac.support';

export type { AuditEntry, Authorization, PermissionView, RoleView } from './rbac.support';
export { RbacError } from './rbac.support';

export interface AuditListOptions {
  cursor?: string;
  limit: number;
  targetId?: string;
  targetType?: string;
}

export interface AuditPageResult {
  items: AuditEntry[];
  nextCursor: string | null;
}

interface CreateRoleInput {
  actorId: string;
  code: string;
  description?: string | null;
  name: string;
  permissions: string[];
}

interface UpdateRoleInput {
  actorId: string;
  description?: string | null;
  name?: string;
  permissions?: string[];
  roleId: string;
}

@Injectable()
export class RbacRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getAuthorization(userId: string): Promise<Authorization> {
    const roles = await this.prisma.userRole.findMany({
      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
      where: { userId },
    });

    return toAuthorization(roles);
  }

  async assignRole(userId: string, roleCode: string): Promise<void> {
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });

    if (role === null) {
      throw new Error(`Role ${roleCode} does not exist`);
    }

    await this.prisma.userRole.upsert({
      create: { roleId: role.id, userId },
      update: {},
      where: { userId_roleId: { roleId: role.id, userId } },
    });
  }

  async removeUser(userId: string): Promise<void> {
    await this.prisma.userRole.deleteMany({ where: { userId } });
  }

  async listRoles(): Promise<RoleView[]> {
    const roles = await this.prisma.role.findMany({
      include: roleInclude,
      orderBy: { code: 'asc' },
    });

    return roles.map((role) => toRoleView(role));
  }

  async listPermissions(): Promise<PermissionView[]> {
    const permissions = await this.prisma.permission.findMany({ orderBy: { code: 'asc' } });

    return permissions.map((permission) => ({
      code: permission.code,
      description: permission.description,
      id: permission.id,
    }));
  }

  createRole(input: CreateRoleInput): Promise<RoleView> {
    return this.prisma.$transaction(async (tx) => {
      const permissionIds = await resolvePermissionIds(tx, input.permissions);
      const role = await tx.role.create({
        data: {
          code: input.code,
          description: input.description ?? null,
          name: input.name,
          permissions: {
            create: permissionIds.map((permissionId) => ({ permissionId })),
          },
        },
        include: roleInclude,
      });
      const view = toRoleView(role);

      await writeAudit(tx, {
        action: 'role.create',
        actorId: input.actorId,
        after: roleSnapshot(view),
        before: null,
        targetId: view.id,
        targetType: 'role',
      });

      return view;
    });
  }

  updateRole(input: UpdateRoleInput): Promise<RoleView> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.role.findUnique({
        include: roleInclude,
        where: { id: input.roleId },
      });

      if (current === null) {
        throw new RbacError(AUTH_ERROR_CODES.RoleNotFound, `Role ${input.roleId} does not exist`);
      }

      const before = toRoleView(current);

      if (input.permissions !== undefined) {
        const permissionIds = await resolvePermissionIds(tx, input.permissions);

        await tx.rolePermission.deleteMany({ where: { roleId: current.id } });

        if (permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: permissionIds.map((permissionId) => ({
              permissionId,
              roleId: current.id,
            })),
          });
        }
      }

      const role = await tx.role.update({
        data: {
          ...(input.description === undefined ? {} : { description: input.description }),
          ...(input.name === undefined ? {} : { name: input.name }),
        },
        include: roleInclude,
        where: { id: current.id },
      });
      const after = toRoleView(role);

      await writeAudit(tx, {
        action: 'role.update',
        actorId: input.actorId,
        after: roleSnapshot(after),
        before: roleSnapshot(before),
        targetId: after.id,
        targetType: 'role',
      });

      return after;
    });
  }

  deleteRole(roleId: string, actorId: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.role.findUnique({
        include: roleInclude,
        where: { id: roleId },
      });

      if (current === null) {
        throw new RbacError(AUTH_ERROR_CODES.RoleNotFound, `Role ${roleId} does not exist`);
      }

      if (current.isSystem) {
        throw new RbacError(AUTH_ERROR_CODES.SystemRole, 'System roles cannot be deleted');
      }

      const before = toRoleView(current);

      await tx.role.delete({ where: { id: roleId } });
      await writeAudit(tx, {
        action: 'role.delete',
        actorId,
        after: null,
        before: roleSnapshot(before),
        targetId: roleId,
        targetType: 'role',
      });
    });
  }

  async getUserRoleCodes(userId: string): Promise<string[]> {
    const roles = await this.prisma.userRole.findMany({
      include: { role: true },
      where: { userId },
    });

    return roles.map((entry) => entry.role.code).toSorted();
  }

  setUserRoles(userId: string, roleCodes: string[], actorId: string): Promise<string[]> {
    return this.prisma.$transaction(async (tx) => {
      const roles = await resolveRoles(tx, roleCodes);
      const beforeRoles = await readUserRoleCodes(tx, userId);
      const afterRoles = roles.map((role) => role.code).toSorted();

      await assertAdminNotRemoved(tx, { afterRoles, beforeRoles, userId });
      await replaceUserRoles(tx, userId, roles);
      await writeAudit(tx, {
        action: 'user.roles.set',
        actorId,
        after: { roles: afterRoles },
        before: { roles: beforeRoles },
        targetId: userId,
        targetType: 'user',
      });

      return afterRoles;
    });
  }

  async listAudit(options: AuditListOptions): Promise<AuditPageResult> {
    const where: Prisma.RoleAuditWhereInput = {};
    const limit = options.limit;
    const query: Prisma.RoleAuditFindManyArgs = {
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      where,
    };

    if (options.targetId !== undefined) {
      where.targetId = options.targetId;
    }

    if (options.targetType !== undefined) {
      where.targetType = options.targetType;
    }

    if (options.cursor !== undefined) {
      query.cursor = { id: options.cursor };
      query.skip = 1;
    }

    const rows = await this.prisma.roleAudit.findMany(query);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: items.map((row) => toAuditEntry(row)),
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
    };
  }
}
