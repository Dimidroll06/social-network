export interface RpcMessage<TRequest, TResponse> {
  request: TRequest;
  response: TResponse;
}

export type MessageContract = Record<string, RpcMessage<unknown, unknown>>;

export const QUEUES = {
  gateway: 'api-gateway',
  posts: 'posts-service',
  users: 'users-service',
} as const;

export type ServicePingRequest = Record<string, never>;

export interface ServicePingResponse {
  service: string;
  status: 'ok';
  timestamp: string;
}

export interface ServiceReadinessResponse {
  service: string;
  status: 'ok' | 'error';
  database: 'ok' | 'error';
  timestamp: string;
}
