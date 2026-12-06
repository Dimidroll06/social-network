/* eslint-disable eslint/init-declarations, unicorn/prefer-ternary */
import type { PermissionCode } from '@social-network/contracts';
import { type CustomDecorator, SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

export type PermissionMode = 'all' | 'any';

export interface PermissionRequirement {
  mode: PermissionMode;
  permissions: PermissionCode[];
}

export interface RequirePermissionsOptions {
  mode?: PermissionMode;
}

export const RequirePermissions = (
  permissions: PermissionCode | PermissionCode[],
  options: RequirePermissionsOptions = {},
): CustomDecorator<typeof PERMISSIONS_KEY> => {
  let list: PermissionCode[];

  if (Array.isArray(permissions)) {
    list = permissions;
  } else {
    list = [permissions];
  }

  return SetMetadata(PERMISSIONS_KEY, {
    mode: options.mode ?? 'all',
    permissions: list,
  });
};
