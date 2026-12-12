/* eslint-disable eslint/exports-last, eslint/max-lines, eslint/no-magic-numbers */
import { z } from 'zod';
import {
  authContextSchema,
  type AuthSession,
  authSessionSchema,
  type LogoutRequest,
  logoutRequestSchema,
  permissionCodeSchema,
  publicUserSchema,
  type RefreshRequest,
  refreshRequestSchema,
  roleCodeSchema,
  type RpcResult,
  rpcResultSchema,
  type SuccessResponse,
  successResponseSchema,
} from './auth.js';
import {
  type ContractMap,
  QUEUES,
  type RpcMessage,
  type ServicePingRequest,
  servicePingRequestSchema,
  type ServicePingResponse,
  servicePingResponseSchemaFor,
  type ServiceReadinessResponse,
  serviceReadinessResponseSchemaFor,
} from './common.js';

export const issueSessionRequestSchema = z.strictObject({
  assignDefaultRole: z.boolean().optional(),
  sessionId: z.uuid().optional(),
  user: publicUserSchema,
});

export type IssueSessionRequest = z.infer<typeof issueSessionRequestSchema>;

export const assignRoleRequestSchema = z.strictObject({
  roleCode: roleCodeSchema,
  userId: z.uuid(),
});

export type AssignRoleRequest = z.infer<typeof assignRoleRequestSchema>;

export const removeUserRequestSchema = z.strictObject({
  userId: z.uuid(),
});

export type RemoveUserRequest = z.infer<typeof removeUserRequestSchema>;

export const revokeUserSessionsRequestSchema = z.strictObject({
  userId: z.uuid(),
});

export type RevokeUserSessionsRequest = z.infer<typeof revokeUserSessionsRequestSchema>;

export const checkPermissionRequestSchema = z.strictObject({
  permission: permissionCodeSchema,
  userId: z.uuid(),
});

export type CheckPermissionRequest = z.infer<typeof checkPermissionRequestSchema>;

export const permissionCheckSchema = z.strictObject({
  allowed: z.boolean(),
  permissions: z.array(permissionCodeSchema),
  roles: z.array(roleCodeSchema),
});

export type PermissionCheck = z.infer<typeof permissionCheckSchema>;

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export const permissionRecordSchema = z.strictObject({
  code: permissionCodeSchema,
  description: z.string().max(200).nullable(),
  id: z.uuid(),
});

export const roleRecordSchema = z.strictObject({
  code: roleCodeSchema,
  createdAt: z.iso.datetime(),
  description: z.string().max(200).nullable(),
  id: z.uuid(),
  isSystem: z.boolean(),
  name: z.string().min(1).max(80),
  permissions: z.array(permissionCodeSchema),
  updatedAt: z.iso.datetime(),
});

export const createRoleRequestSchema = z.strictObject({
  auth: authContextSchema,
  code: roleCodeSchema,
  description: z.string().max(200).nullable().optional(),
  name: z.string().min(1).max(80),
  permissions: z.array(permissionCodeSchema),
});

export const updateRoleRequestSchema = z
  .strictObject({
    auth: authContextSchema,
    description: z.string().max(200).nullable().optional(),
    name: z.string().min(1).max(80).optional(),
    permissions: z.array(permissionCodeSchema).optional(),
    roleId: z.uuid(),
  })
  .refine(
    (input) =>
      input.description !== undefined ||
      input.name !== undefined ||
      input.permissions !== undefined,
    { message: 'At least one role field is required' },
  );

export const roleTargetRequestSchema = z.strictObject({
  auth: authContextSchema,
  roleId: z.uuid(),
});

export const rolesListRequestSchema = z.strictObject({
  auth: authContextSchema,
});

export const rolesListResponseSchema = z.strictObject({
  items: z.array(roleRecordSchema),
});

export const permissionsListRequestSchema = z.strictObject({
  auth: authContextSchema,
});

export const permissionsListResponseSchema = z.strictObject({
  items: z.array(permissionRecordSchema),
});

export const userRolesGetRequestSchema = z.strictObject({
  auth: authContextSchema,
  userId: z.uuid(),
});

export const userRolesGetResponseSchema = z.strictObject({
  roles: z.array(roleCodeSchema),
});

export const userRolesSetRequestSchema = z.strictObject({
  auth: authContextSchema,
  roleCodes: z.array(roleCodeSchema),
  userId: z.uuid(),
});

export const roleAuditEntrySchema = z.strictObject({
  action: z.string().min(1).max(80),
  actorId: z.uuid(),
  after: z.unknown().nullable(),
  before: z.unknown().nullable(),
  createdAt: z.iso.datetime(),
  id: z.uuid(),
  targetId: z.string().min(1).max(100),
  targetType: z.string().min(1).max(40),
});

export const auditListRequestSchema = z.strictObject({
  auth: authContextSchema,
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  targetId: z.string().min(1).max(100).optional(),
  targetType: z.string().min(1).max(40).optional(),
});

export const auditPageSchema = z.strictObject({
  items: z.array(roleAuditEntrySchema),
  nextCursor: z.string().min(1).nullable(),
});

export type PermissionRecord = z.infer<typeof permissionRecordSchema>;
export type RoleRecord = z.infer<typeof roleRecordSchema>;
export type CreateRoleRequest = z.infer<typeof createRoleRequestSchema>;
export type UpdateRoleRequest = z.infer<typeof updateRoleRequestSchema>;
export type RoleTargetRequest = z.infer<typeof roleTargetRequestSchema>;
export type RolesListRequest = z.infer<typeof rolesListRequestSchema>;
export type RolesListResponse = z.infer<typeof rolesListResponseSchema>;
export type PermissionsListRequest = z.infer<typeof permissionsListRequestSchema>;
export type PermissionsListResponse = z.infer<typeof permissionsListResponseSchema>;
export type UserRolesGetRequest = z.infer<typeof userRolesGetRequestSchema>;
export type UserRolesGetResponse = z.infer<typeof userRolesGetResponseSchema>;
export type UserRolesSetRequest = z.infer<typeof userRolesSetRequestSchema>;
export type RoleAuditEntry = z.infer<typeof roleAuditEntrySchema>;
export type AuditListRequest = z.infer<typeof auditListRequestSchema>;
export type AuditPage = z.infer<typeof auditPageSchema>;

export const AUTH_SERVICE = QUEUES.auth;

export const AuthPatterns = {
  AssignRole: 'auth.assignRole',
  AuditList: 'auth.audit.list',
  CheckPermission: 'auth.checkPermission',
  IssueSession: 'auth.issueSession',
  Logout: 'auth.logout',
  PermissionsList: 'auth.permissions.list',
  Ping: 'auth.ping',
  Readiness: 'auth.readiness',
  Refresh: 'auth.refresh',
  RemoveUser: 'auth.removeUser',
  RevokeUserSessions: 'auth.revokeUserSessions',
  RoleCreate: 'auth.roles.create',
  RoleDelete: 'auth.roles.delete',
  RoleUpdate: 'auth.roles.update',
  RolesList: 'auth.roles.list',
  UserRolesGet: 'auth.userRoles.get',
  UserRolesSet: 'auth.userRoles.set',
} as const;

export type AuthPattern = (typeof AuthPatterns)[keyof typeof AuthPatterns];

export interface AuthMessages {
  [AuthPatterns.AssignRole]: RpcMessage<AssignRoleRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.AuditList]: RpcMessage<AuditListRequest, RpcResult<AuditPage>>;
  [AuthPatterns.CheckPermission]: RpcMessage<CheckPermissionRequest, RpcResult<PermissionCheck>>;
  [AuthPatterns.IssueSession]: RpcMessage<IssueSessionRequest, RpcResult<AuthSession>>;
  [AuthPatterns.Logout]: RpcMessage<LogoutRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.PermissionsList]: RpcMessage<
    PermissionsListRequest,
    RpcResult<PermissionsListResponse>
  >;
  [AuthPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [AuthPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
  [AuthPatterns.Refresh]: RpcMessage<RefreshRequest, RpcResult<AuthSession>>;
  [AuthPatterns.RemoveUser]: RpcMessage<RemoveUserRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.RevokeUserSessions]: RpcMessage<
    RevokeUserSessionsRequest,
    RpcResult<SuccessResponse>
  >;
  [AuthPatterns.RoleCreate]: RpcMessage<CreateRoleRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.RoleDelete]: RpcMessage<RoleTargetRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.RoleUpdate]: RpcMessage<UpdateRoleRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.RolesList]: RpcMessage<RolesListRequest, RpcResult<RolesListResponse>>;
  [AuthPatterns.UserRolesGet]: RpcMessage<UserRolesGetRequest, RpcResult<UserRolesGetResponse>>;
  [AuthPatterns.UserRolesSet]: RpcMessage<UserRolesSetRequest, RpcResult<SuccessResponse>>;
}

export const authContract = {
  [AuthPatterns.AssignRole]: {
    request: assignRoleRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.AuditList]: {
    request: auditListRequestSchema,
    response: rpcResultSchema(auditPageSchema),
  },
  [AuthPatterns.CheckPermission]: {
    request: checkPermissionRequestSchema,
    response: rpcResultSchema(permissionCheckSchema),
  },
  [AuthPatterns.IssueSession]: {
    request: issueSessionRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [AuthPatterns.Logout]: {
    request: logoutRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.PermissionsList]: {
    request: permissionsListRequestSchema,
    response: rpcResultSchema(permissionsListResponseSchema),
  },
  [AuthPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.auth),
  },
  [AuthPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.auth),
  },
  [AuthPatterns.Refresh]: {
    request: refreshRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [AuthPatterns.RemoveUser]: {
    request: removeUserRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.RevokeUserSessions]: {
    request: revokeUserSessionsRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.RoleCreate]: {
    request: createRoleRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.RoleDelete]: {
    request: roleTargetRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.RoleUpdate]: {
    request: updateRoleRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [AuthPatterns.RolesList]: {
    request: rolesListRequestSchema,
    response: rpcResultSchema(rolesListResponseSchema),
  },
  [AuthPatterns.UserRolesGet]: {
    request: userRolesGetRequestSchema,
    response: rpcResultSchema(userRolesGetResponseSchema),
  },
  [AuthPatterns.UserRolesSet]: {
    request: userRolesSetRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
} as const satisfies ContractMap<AuthMessages>;
