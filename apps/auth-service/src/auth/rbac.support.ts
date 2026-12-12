/* eslint-disable eslint/no-magic-numbers, import/exports-last */
import { type ApiErrorCode, AUTH_ERROR_CODES, ROLE_CODES } from '@social-network/contracts';
import { Prisma } from '../generated/prisma/client';

export interface Authorization {
  permissions: string[];
  roles: string[];
}

export interface RoleView {
  code: string;
  createdAt: Date;
  description: string | null;
  id: string;
  isSystem: boolean;
  name: string;
  permissions: string[];
  updatedAt: Date;
}

export interface PermissionView {
  code: string;
  description: string | null;
  id: string;
}

export interface AuditEntry {
  action: string;
  actorId: string;
  after: unknown;
  before: unknown;
  createdAt: Date;
  id: string;
  targetId: string;
  targetType: string;
}

export interface RoleIdentity {
  code: string;
  id: string;
}

export interface AuditWrite {
  action: string;
  actorId: string;
  after: unknown;
  before: unknown;
  targetId: string;
  targetType: string;
}

interface RoleWithPermissions {
  role: {
    code: string;
    permissions: { permission: { code: string } }[];
  };
}

interface RoleRow {
  code: string;
  createdAt: Date;
  description: string | null;
  id: string;
  isSystem: boolean;
  name: string;
  permissions: { permission: { code: string } }[];
  updatedAt: Date;
}

interface AuditRow {
  action: string;
  actorId: string;
  after: Prisma.JsonValue | null;
  before: Prisma.JsonValue | null;
  createdAt: Date;
  id: string;
  targetId: string;
  targetType: string;
}

export type Transaction = Prisma.TransactionClient;

export const roleInclude = {
  permissions: {
    include: {
      permission: true,
    },
  },
} as const;

export class RbacError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'RbacError';
  }
}

export function toAuthorization(roles: RoleWithPermissions[]): Authorization {
  const roleCodes = new Set<string>();
  const permissionCodes = new Set<string>();

  for (const userRole of roles) {
    roleCodes.add(userRole.role.code);

    for (const rolePermission of userRole.role.permissions) {
      permissionCodes.add(rolePermission.permission.code);
    }
  }

  return {
    permissions: [...permissionCodes].toSorted(),
    roles: [...roleCodes].toSorted(),
  };
}

export function toRoleView(role: RoleRow): RoleView {
  return {
    code: role.code,
    createdAt: role.createdAt,
    description: role.description,
    id: role.id,
    isSystem: role.isSystem,
    name: role.name,
    permissions: role.permissions.map((entry) => entry.permission.code).toSorted(),
    updatedAt: role.updatedAt,
  };
}

export function toAuditEntry(row: AuditRow): AuditEntry {
  return {
    action: row.action,
    actorId: row.actorId,
    after: row.after,
    before: row.before,
    createdAt: row.createdAt,
    id: row.id,
    targetId: row.targetId,
    targetType: row.targetType,
  };
}

export function roleSnapshot(role: RoleView): Record<string, unknown> {
  return {
    code: role.code,
    createdAt: role.createdAt.toISOString(),
    description: role.description,
    id: role.id,
    isSystem: role.isSystem,
    name: role.name,
    permissions: role.permissions,
    updatedAt: role.updatedAt.toISOString(),
  };
}

function toJsonInput(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (value === null || value === undefined) {
    return Prisma.DbNull;
  }

  return value;
}

function missingValues(values: string[], known: Set<string>): string[] {
  return values.filter((value) => !known.has(value));
}

export async function resolvePermissionIds(
  tx: Transaction,
  permissionCodes: string[],
): Promise<string[]> {
  const codes = [...new Set(permissionCodes)];

  if (codes.length === 0) {
    return [];
  }

  const permissions = await tx.permission.findMany({ where: { code: { in: codes } } });
  const known = new Set(permissions.map((permission) => permission.code));
  const missing = missingValues(codes, known);

  if (missing.length > 0) {
    throw new RbacError('bad_request', `Unknown permissions: ${missing.join(', ')}`);
  }

  return permissions.map((permission) => permission.id);
}

export async function resolveRoles(tx: Transaction, roleCodes: string[]): Promise<RoleIdentity[]> {
  const codes = [...new Set(roleCodes)];

  if (codes.length === 0) {
    return [];
  }

  const roles = await tx.role.findMany({ where: { code: { in: codes } } });
  const known = new Set(roles.map((role) => role.code));
  const missing = missingValues(codes, known);

  if (missing.length > 0) {
    throw new RbacError(AUTH_ERROR_CODES.RoleNotFound, `Unknown roles: ${missing.join(', ')}`);
  }

  return roles.map((role) => ({ code: role.code, id: role.id }));
}

export async function readUserRoleCodes(tx: Transaction, userId: string): Promise<string[]> {
  const current = await tx.userRole.findMany({ include: { role: true }, where: { userId } });

  return current.map((entry) => entry.role.code).toSorted();
}

export interface AdminRoleChange {
  afterRoles: string[];
  beforeRoles: string[];
  userId: string;
}

export async function assertAdminNotRemoved(
  tx: Transaction,
  change: AdminRoleChange,
): Promise<void> {
  const removesAdmin =
    change.beforeRoles.includes(ROLE_CODES.Admin) && !change.afterRoles.includes(ROLE_CODES.Admin);

  if (!removesAdmin) {
    return;
  }

  const otherAdmins = await tx.userRole.count({
    where: {
      role: { code: ROLE_CODES.Admin },
      userId: { not: change.userId },
    },
  });

  if (otherAdmins === 0) {
    throw new RbacError(AUTH_ERROR_CODES.LastAdmin, 'Cannot remove the last admin');
  }
}

export async function replaceUserRoles(
  tx: Transaction,
  userId: string,
  roles: RoleIdentity[],
): Promise<void> {
  await tx.userRole.deleteMany({ where: { userId } });

  if (roles.length === 0) {
    return;
  }

  await tx.userRole.createMany({
    data: roles.map((role) => ({ roleId: role.id, userId })),
  });
}

export async function writeAudit(tx: Transaction, entry: AuditWrite): Promise<void> {
  await tx.roleAudit.create({
    data: {
      action: entry.action,
      actorId: entry.actorId,
      after: toJsonInput(entry.after),
      before: toJsonInput(entry.before),
      targetId: entry.targetId,
      targetType: entry.targetType,
    },
  });
}
