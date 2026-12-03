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

/** Nest DI token for the posts-service client. */
export const POSTS_SERVICE = QUEUES.posts;

export const PostsPatterns = {
  Ping: 'posts.ping',
  Readiness: 'posts.readiness',
} as const;

export type PostsPattern = (typeof PostsPatterns)[keyof typeof PostsPatterns];

export interface PostsMessages {
  [PostsPatterns.Ping]: RpcMessage<ServicePingRequest, ServicePingResponse>;
  [PostsPatterns.Readiness]: RpcMessage<ServicePingRequest, ServiceReadinessResponse>;
}

export const postsContract = {
  [PostsPatterns.Ping]: {
    request: servicePingRequestSchema,
    response: servicePingResponseSchemaFor(QUEUES.posts),
  },
  [PostsPatterns.Readiness]: {
    request: servicePingRequestSchema,
    response: serviceReadinessResponseSchemaFor(QUEUES.posts),
  },
} as const satisfies ContractMap<PostsMessages>;
