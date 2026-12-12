import type { PermissionCode } from '@social-network/contracts';

export interface RoleFormValues {
  code: string;
  description: string;
  name: string;
  permissions: PermissionCode[];
}
