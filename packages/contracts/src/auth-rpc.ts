import { z } from 'zod';
import {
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

export const AUTH_SERVICE = QUEUES.auth;

export const AuthPatterns = {
  AssignRole: 'auth.assignRole',
  CheckPermission: 'auth.checkPermission',
  IssueSession: 'auth.issueSession',
  Logout: 'auth.logout',
  Ping: 'auth.ping',
  Readiness: 'auth.readiness',
  Refresh: 'auth.refresh',
  RemoveUser: 'auth.removeUser',
  RevokeUserSessions: 'auth.revokeUserSessions',
} as const;

export type AuthPattern = (typeof AuthPatterns)[keyof typeof AuthPatterns];

export interface AuthMessages {
  [AuthPatterns.AssignRole]: RpcMessage<AssignRoleRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.CheckPermission]: RpcMessage<CheckPermissionRequest, RpcResult<PermissionCheck>>;
  [AuthPatterns.IssueSession]: RpcMessage<IssueSessionRequest, RpcResult<AuthSession>>;
  [AuthPatterns.Logout]: RpcMessage<LogoutRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [AuthPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
  [AuthPatterns.Refresh]: RpcMessage<RefreshRequest, RpcResult<AuthSession>>;
  [AuthPatterns.RemoveUser]: RpcMessage<RemoveUserRequest, RpcResult<SuccessResponse>>;
  [AuthPatterns.RevokeUserSessions]: RpcMessage<
    RevokeUserSessionsRequest,
    RpcResult<SuccessResponse>
  >;
}

export const authContract = {
  [AuthPatterns.AssignRole]: {
    request: assignRoleRequestSchema,
    response: rpcResultSchema(successResponseSchema),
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
} as const satisfies ContractMap<AuthMessages>;
