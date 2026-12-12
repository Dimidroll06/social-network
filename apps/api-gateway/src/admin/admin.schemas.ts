import {
  auditListRequestSchema,
  createRoleRequestSchema,
  updateRoleRequestSchema,
  userRolesSetRequestSchema,
} from '@social-network/contracts';
import { z } from 'zod';

const createRoleShape = createRoleRequestSchema.shape;
const updateRoleShape = updateRoleRequestSchema.shape;
const auditShape = auditListRequestSchema.shape;
const userRolesShape = userRolesSetRequestSchema.shape;

const createRoleBodySchema = z.strictObject({
  code: createRoleShape.code,
  description: createRoleShape.description,
  name: createRoleShape.name,
  permissions: createRoleShape.permissions,
});

const updateRoleBodySchema = z
  .strictObject({
    description: updateRoleShape.description,
    name: updateRoleShape.name,
    permissions: updateRoleShape.permissions,
  })
  .refine(
    (input) =>
      input.description !== undefined ||
      input.name !== undefined ||
      input.permissions !== undefined,
    { message: 'At least one role field is required' },
  );

const auditQuerySchema = z.strictObject({
  cursor: auditShape.cursor,
  limit: auditShape.limit,
  targetId: auditShape.targetId,
  targetType: auditShape.targetType,
});

const setUserRolesBodySchema = z.strictObject({
  roleCodes: userRolesShape.roleCodes,
});

const maintenanceResultSchema = z.strictObject({
  updated: z.number().int().nonnegative(),
});

export type CreateRoleBody = z.infer<typeof createRoleBodySchema>;
export type UpdateRoleBody = z.infer<typeof updateRoleBodySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
export type SetUserRolesBody = z.infer<typeof setUserRolesBodySchema>;
export type MaintenanceResult = z.infer<typeof maintenanceResultSchema>;

export {
  auditQuerySchema,
  createRoleBodySchema,
  maintenanceResultSchema,
  setUserRolesBodySchema,
  updateRoleBodySchema,
};
