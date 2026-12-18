/* eslint-disable eslint/exports-last, eslint/init-declarations, eslint/max-lines-per-function, eslint/max-statements */
import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import { defer, firstValueFrom, from, type Observable } from 'rxjs';
import { RmqAckInterceptor } from './rmq-ack.interceptor.js';
import { runWithRpcContext } from './rpc-context.js';
import {
  RPC_IDEMPOTENCY_STORE,
  RPC_SERVER_OPTIONS,
  type RpcIdempotencyAcquireResult,
  type RpcIdempotencyStore,
} from './rpc-idempotency.store.js';
import { isRpcEnvelope, type RpcEnvelope } from './rpc-protocol.js';

const DEFAULT_IN_PROGRESS_TTL_MS = 60_000;
const DEFAULT_DONE_TTL_MS = 86_400_000;

export interface RpcServerRuntimeOptions {
  doneTtlMs?: number;
  inProgressTtlMs?: number;
  redisUrl?: string;
}

interface RpcContextWithPattern {
  getPattern?: () => unknown;
}

function failure(
  code: string,
  message: string,
): { error: { code: string; message: string }; ok: false } {
  return { error: { code, message }, ok: false };
}

function resolvePattern(context: ExecutionContext): string {
  const rpcContext = context.switchToRpc().getContext<RpcContextWithPattern | undefined>();

  if (rpcContext !== undefined && typeof rpcContext.getPattern === 'function') {
    const pattern = rpcContext.getPattern();

    if (typeof pattern === 'string') {
      return pattern;
    }
  }

  return context.getHandler().name;
}

@Injectable()
export class RpcServerInterceptor implements NestInterceptor {
  private readonly doneTtlMs: number;

  private readonly inProgressTtlMs: number;

  private readonly logger = new Logger(RpcServerInterceptor.name);

  constructor(
    @Inject(RPC_IDEMPOTENCY_STORE) private readonly store: RpcIdempotencyStore,
    @Inject(RPC_SERVER_OPTIONS) private readonly options: RpcServerRuntimeOptions = {},
    private readonly ack: RmqAckInterceptor = new RmqAckInterceptor(),
  ) {
    this.doneTtlMs = options.doneTtlMs ?? DEFAULT_DONE_TTL_MS;
    this.inProgressTtlMs = options.inProgressTtlMs ?? DEFAULT_IN_PROGRESS_TTL_MS;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'rpc') {
      return next.handle();
    }

    const data: unknown = context.switchToRpc().getData();

    if (!isRpcEnvelope(data)) {
      return this.ack.intercept(context, { handle: () => next.handle() });
    }

    const outcome$ = defer(() => from(this.handleEnvelope(context, next, data)));

    return this.ack.intercept(context, { handle: () => outcome$ });
  }

  private handleEnvelope(
    context: ExecutionContext,
    next: CallHandler,
    envelope: RpcEnvelope,
  ): Promise<unknown> {
    return runWithRpcContext(
      { deadlineAt: envelope.meta.deadlineAt, requestId: envelope.meta.requestId },
      async () => {
        if (envelope.meta.deadlineAt <= Date.now()) {
          return failure('deadline_exceeded', 'RPC request deadline exceeded');
        }

        const pattern = resolvePattern(context);
        const key = `rpc:idempotency:${pattern}:${envelope.meta.requestId}`;
        let acquired: RpcIdempotencyAcquireResult;

        try {
          acquired = await this.store.acquire(key, this.inProgressTtlMs);
        } catch {
          return failure('service_unavailable', 'RPC idempotency store is unavailable');
        }

        if (acquired.status === 'done') {
          return acquired.result;
        }

        if (acquired.status === 'in_progress') {
          return failure('request_in_progress', 'RPC request is already in progress');
        }

        try {
          const result: unknown = await firstValueFrom<unknown>(next.handle());

          try {
            await this.store.complete(key, result, this.doneTtlMs);
          } catch {
            this.logger.warn(`Failed to persist idempotent result for ${key}`);
          }

          return result;
        } catch (error) {
          try {
            await this.store.release(key);
          } catch {
            this.logger.warn(`Failed to release idempotency key ${key}`);
          }

          throw error;
        }
      },
    );
  }
}
