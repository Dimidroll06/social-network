/* eslint-disable import/exports-last, eslint/no-ternary, unicorn/no-null */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface Authorization {
  permissions: string[];
  roles: string[];
}

export interface UserRecord {
  createdAt: Date;
  email: string;
  id: string;
  passwordHash: string;
  updatedAt: Date;
  username: string;
}

export interface UserWithAuthorization extends UserRecord {
  authorization: Authorization;
}

interface RoleWithPermissions {
  role: {
    code: string;
    permissions: { permission: { code: string } }[];
  };
}

interface UserRow {
  createdAt: Date;
  email: string;
  id: string;
  passwordHash: string;
  roles: RoleWithPermissions[];
  updatedAt: Date;
  username: string;
}

const userInclude = {
  roles: {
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
  },
} as const;

function toAuthorization(roles: RoleWithPermissions[]): Authorization {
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

function toUserWithAuthorization(row: UserRow): UserWithAuthorization {
  return {
    authorization: toAuthorization(row.roles),
    createdAt: row.createdAt,
    email: row.email,
    id: row.id,
    passwordHash: row.passwordHash,
    updatedAt: row.updatedAt,
    username: row.username,
  };
}

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<UserWithAuthorization | null> {
    const row = await this.prisma.user.findUnique({
      include: userInclude,
      where: { email },
    });

    return row === null ? null : toUserWithAuthorization(row);
  }

  async findById(id: string): Promise<UserWithAuthorization | null> {
    const row = await this.prisma.user.findUnique({
      include: userInclude,
      where: { id },
    });

    return row === null ? null : toUserWithAuthorization(row);
  }

  async findByUsername(username: string): Promise<UserWithAuthorization | null> {
    const row = await this.prisma.user.findUnique({
      include: userInclude,
      where: { username },
    });

    return row === null ? null : toUserWithAuthorization(row);
  }

  async create(input: {
    email: string;
    passwordHash: string;
    roleCode: string;
    username: string;
  }): Promise<UserWithAuthorization> {
    const row = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash: input.passwordHash,
        roles: {
          create: {
            role: {
              connect: {
                code: input.roleCode,
              },
            },
          },
        },
        username: input.username,
      },
      include: userInclude,
    });

    return toUserWithAuthorization(row);
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      data: { passwordHash },
      where: { id: userId },
    });
  }
}

export function isUniqueConstraintError(error: unknown): error is { meta?: { target?: string[] } } {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }

  return error.code === 'P2002';
}
