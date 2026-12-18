export type RpcIdempotencyAcquireResult =
  { status: 'acquired' } | { result: unknown; status: 'done' } | { status: 'in_progress' };

export interface RpcIdempotencyStore {
  acquire: (key: string, inProgressTtlMs: number) => Promise<RpcIdempotencyAcquireResult>;
  complete: (key: string, result: unknown, doneTtlMs: number) => Promise<void>;
  release: (key: string) => Promise<void>;
}

export const RPC_IDEMPOTENCY_STORE = Symbol('RPC_IDEMPOTENCY_STORE');
export const RPC_REDIS_CLIENT = Symbol('RPC_REDIS_CLIENT');
export const RPC_SERVER_OPTIONS = Symbol('RPC_SERVER_OPTIONS');
