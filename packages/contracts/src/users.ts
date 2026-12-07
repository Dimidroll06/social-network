import { z } from 'zod';
import {
  type AuthSession,
  authSessionSchema,
  type ChangePasswordRequest,
  changePasswordRequestSchema,
  type LoginRequest,
  loginRequestSchema,
  type PublicUser,
  publicUserSchema,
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

export const findUserByIdRequestSchema = z.strictObject({
  id: z.uuid(),
});

export type FindUserByIdRequest = z.infer<typeof findUserByIdRequestSchema>;

export const UsersPatterns = {
  ChangePassword: 'users.changePassword',
  IdentityFindById: 'users.identity.findById',
  Login: 'users.login',
  Ping: 'users.ping',
  Readiness: 'users.readiness',
  Register: 'users.register',
} as const;

export type UsersPattern = (typeof UsersPatterns)[keyof typeof UsersPatterns];

export interface UsersMessages {
  [UsersPatterns.Register]: RpcMessage<RegisterRequest, RpcResult<AuthSession>>;
  [UsersPatterns.Login]: RpcMessage<LoginRequest, RpcResult<AuthSession>>;
  [UsersPatterns.ChangePassword]: RpcMessage<ChangePasswordRequest, RpcResult<SuccessResponse>>;
  [UsersPatterns.IdentityFindById]: RpcMessage<FindUserByIdRequest, RpcResult<PublicUser>>;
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
  [UsersPatterns.ChangePassword]: {
    request: changePasswordRequestSchema,
    response: rpcResultSchema(successResponseSchema),
  },
  [UsersPatterns.IdentityFindById]: {
    request: findUserByIdRequestSchema,
    response: rpcResultSchema(publicUserSchema),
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
