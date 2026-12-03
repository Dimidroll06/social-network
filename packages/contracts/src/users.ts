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
  Ping: 'users.ping',
  Readiness: 'users.readiness',
} as const;

export type UsersPattern = (typeof UsersPatterns)[keyof typeof UsersPatterns];

export interface UsersMessages {
  [UsersPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [UsersPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
}

export const usersContract = {
  [UsersPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.users),
  },
  [UsersPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.users),
  },
} as const satisfies ContractMap<UsersMessages>;
