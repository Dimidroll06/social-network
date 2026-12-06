import {
  type AuthSession,
  authSessionSchema,
  type ChangePasswordRequest,
  changePasswordRequestSchema,
  type LoginRequest,
  loginRequestSchema,
  type LogoutRequest,
  logoutRequestSchema,
  type RefreshRequest,
  refreshRequestSchema,
  type RegisterRequest,
  registerRequestSchema,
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

/** Nest DI token for the users-service client. */
export const USERS_SERVICE = QUEUES.users;

export const UsersPatterns = {
  ChangePassword: 'users.auth.changePassword',
  Login: 'users.auth.login',
  Logout: 'users.auth.logout',
  Ping: 'users.ping',
  Readiness: 'users.readiness',
  Refresh: 'users.auth.refresh',
  Register: 'users.auth.register',
} as const;

export type UsersPattern = (typeof UsersPatterns)[keyof typeof UsersPatterns];

export interface UsersMessages {
  [UsersPatterns.Register]: RpcMessage<RegisterRequest, RpcResult<AuthSession>>;
  [UsersPatterns.Login]: RpcMessage<LoginRequest, RpcResult<AuthSession>>;
  [UsersPatterns.Refresh]: RpcMessage<RefreshRequest, RpcResult<AuthSession>>;
  [UsersPatterns.Logout]: RpcMessage<LogoutRequest, RpcResult<SuccessResponse>>;
  [UsersPatterns.ChangePassword]: RpcMessage<ChangePasswordRequest, RpcResult<SuccessResponse>>;
  [UsersPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [UsersPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
}

export const usersContract = {
  [UsersPatterns.Register]: {
    request: registerRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.Login]: {
    request: loginRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.Refresh]: {
    request: refreshRequestSchema,
    response: rpcResultSchema(authSessionSchema),
  },
  [UsersPatterns.Logout]: {
    request: logoutRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [UsersPatterns.ChangePassword]: {
    request: changePasswordRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [UsersPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.users),
  },
  [UsersPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.users),
  },
} as const satisfies ContractMap<UsersMessages>;
