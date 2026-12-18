/* eslint-disable eslint/exports-last, eslint/no-magic-numbers, eslint/no-underscore-dangle, eslint/no-ternary */
export const RPC_ENVELOPE_VERSION = 1 as const;

export interface RpcRequestMeta {
  attempt: number;
  deadlineAt: number;
  requestId: string;
}

export interface RpcEnvelope<TPayload = unknown> {
  __rpc: typeof RPC_ENVELOPE_VERSION;
  meta: RpcRequestMeta;
  payload: TPayload;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isRpcEnvelope(value: unknown): value is RpcEnvelope {
  if (!isRecord(value) || value.__rpc !== RPC_ENVELOPE_VERSION) {
    return false;
  }

  const { meta } = value;

  return (
    isRecord(meta) &&
    typeof meta.attempt === 'number' &&
    typeof meta.deadlineAt === 'number' &&
    typeof meta.requestId === 'string' &&
    'payload' in value
  );
}

export function unwrapRpcEnvelope(value: unknown): unknown {
  return isRpcEnvelope(value) ? value.payload : value;
}
