import { z } from 'zod';

export interface RpcMessage<TRequest, TResponse> {
  request: TRequest;
  response: TResponse;
}

export type MessageContract = Record<string, RpcMessage<unknown, unknown>>;

export const QUEUES = {
  auth: 'auth-service',
  gateway: 'api-gateway',
  posts: 'posts-service',
  users: 'users-service',
} as const;

export const SERVICE_NAMES = [QUEUES.auth, QUEUES.gateway, QUEUES.posts, QUEUES.users] as const;

export const serviceNameSchema = z.enum(SERVICE_NAMES);

export type ServiceName = z.infer<typeof serviceNameSchema>;

export const servicePingRequestSchema = z.strictObject({});

export type ServicePingRequest = z.infer<typeof servicePingRequestSchema>;

export const servicePingResponseSchema = z.strictObject({
  service: serviceNameSchema,
  status: z.literal('ok'),
  timestamp: z.iso.datetime(),
});

export type ServicePingResponse = z.infer<typeof servicePingResponseSchema>;

export function servicePingResponseSchemaFor<TService extends ServiceName>(
  service: TService,
): z.ZodType<Omit<ServicePingResponse, 'service'> & { service: TService }> {
  return z.strictObject({
    service: z.literal(service),
    status: z.literal('ok'),
    timestamp: z.iso.datetime(),
  });
}

export const serviceReadinessResponseSchema = z.strictObject({
  database: z.enum(['ok', 'error']),
  service: serviceNameSchema,
  status: z.enum(['ok', 'error']),
  timestamp: z.iso.datetime(),
});

export type ServiceReadinessResponse = z.infer<typeof serviceReadinessResponseSchema>;

export function serviceReadinessResponseSchemaFor<TService extends ServiceName>(
  service: TService,
): z.ZodType<Omit<ServiceReadinessResponse, 'service'> & { service: TService }> {
  return z.strictObject({
    database: z.enum(['ok', 'error']),
    service: z.literal(service),
    status: z.enum(['ok', 'error']),
    timestamp: z.iso.datetime(),
  });
}

export interface RpcContract<TRequest, TResponse> {
  request: z.ZodType<TRequest>;
  response: z.ZodType<TResponse>;
}

export type ContractMap<TMessages> = {
  [Key in keyof TMessages]: TMessages[Key] extends RpcMessage<infer TRequest, infer TResponse>
    ? RpcContract<TRequest, TResponse>
    : never;
};
