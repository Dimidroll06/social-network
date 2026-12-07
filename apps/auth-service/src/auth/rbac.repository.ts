/* eslint-disable import/exports-last */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface Authorization {
  permissions: string[];
  roles: string[];
}

interface RoleWithPermissions {
  role: {
    code: string;
    permissions: { permission: { code: string } }[];
  };
}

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
}
