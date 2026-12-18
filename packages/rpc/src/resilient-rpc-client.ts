/* eslint-disable eslint/init-declarations, eslint/max-classes-per-file, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-ternary, import/exports-last, import/no-nodejs-modules, promise/avoid-new */
import { randomUUID } from 'node:crypto';
import type { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { getRpcRequestContext } from './rpc-context.js';
import { RPC_ENVELOPE_VERSION, type RpcEnvelope } from './rpc-protocol.js';

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_RETRY_ATTEMPTS = 1;
const DEFAULT_RETRY_DELAY_MS = 150;
const DEFAULT_MAX_RETRY_DELAY_MS = 2000;
const DEFAULT_FAILURE_THRESHOLD = 5;
const DEFAULT_COOLDOWN_MS = 15_000;
const JITTER_DIVISOR = 2;

export interface ResilientRpcOptions {
  cooldownMs?: number;
  failureThreshold?: number;
  jitter?: boolean;
  maxRetryDelayMs?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
  serviceName: string;
  timeoutMs?: number;
}

export interface RpcSendOptions {
  deadlineAt?: number;
  maxRetries?: number;
}

interface CircuitState {
  failures: number;
  openUntil: number;
}

export class RpcUnavailableError extends Error {
  readonly code = 'service_unavailable' as const;
  readonly pattern: string;
  readonly serviceName: string;

  constructor(serviceName: string, pattern: string, cause: unknown) {
    super(`${serviceName} is unavailable for ${pattern}`, { cause });
    this.name = 'RpcUnavailableError';
    this.pattern = pattern;
    this.serviceName = serviceName;
  }
}

export class RpcDeadlineExceededError extends Error {
  readonly code = 'deadline_exceeded' as const;
  readonly pattern: string;
  readonly serviceName: string;

  constructor(serviceName: string, pattern: string, cause?: unknown) {
    super(`${serviceName} deadline exceeded for ${pattern}`, { cause });
    this.name = 'RpcDeadlineExceededError';
    this.pattern = pattern;
    this.serviceName = serviceName;
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function retryDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  jitter: boolean,
): number {
  const cap = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);

  if (!jitter) {
    return cap;
  }

  return cap / JITTER_DIVISOR + Math.random() * (cap / JITTER_DIVISOR);
}

export class ResilientRpcClient {
  private readonly circuit = new Map<string, CircuitState>();

  private readonly cooldownMs: number;

  private readonly failureThreshold: number;

  private readonly jitter: boolean;

  private readonly maxRetryDelayMs: number;

  private readonly retryAttempts: number;

  private readonly retryDelayMs: number;

  private readonly serviceName: string;

  private readonly timeoutMs: number;

  constructor(
    private readonly client: ClientProxy,
    options: ResilientRpcOptions,
  ) {
    this.serviceName = options.serviceName;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retryAttempts = options.retryAttempts ?? DEFAULT_RETRY_ATTEMPTS;
    this.retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.jitter = options.jitter ?? true;
    this.failureThreshold = options.failureThreshold ?? DEFAULT_FAILURE_THRESHOLD;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  }

  async send<TResult>(
    pattern: string,
    input: unknown,
    options: RpcSendOptions = {},
  ): Promise<TResult> {
    const now = Date.now();
    const inheritedDeadline = getRpcRequestContext()?.deadlineAt;
    const deadlineAt = Math.min(
      now + this.timeoutMs,
      inheritedDeadline ?? Number.POSITIVE_INFINITY,
      options.deadlineAt ?? Number.POSITIVE_INFINITY,
    );
    const maxRetries = Math.max(
      0,
      Math.min(this.retryAttempts, options.maxRetries ?? this.retryAttempts),
    );
    const requestId = randomUUID();
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const remaining = deadlineAt - Date.now();

      if (remaining <= 0) {
        throw new RpcDeadlineExceededError(this.serviceName, pattern, lastError);
      }

      this.assertCircuitClosed(pattern);

      const envelope: RpcEnvelope = {
        __rpc: RPC_ENVELOPE_VERSION,
        meta: {
          attempt,
          deadlineAt,
          requestId,
        },
        payload: input,
      };

      try {
        const result = await firstValueFrom(
          this.client.send<TResult>(pattern, envelope).pipe(timeout(remaining)),
        );

        this.circuit.delete(pattern);

        return result;
      } catch (error) {
        lastError = error;
        this.recordFailure(pattern);
      }

      if (attempt < maxRetries) {
        const wait = retryDelay(attempt, this.retryDelayMs, this.maxRetryDelayMs, this.jitter);

        if (Date.now() + wait >= deadlineAt) {
          break;
        }

        await delay(wait);
      }
    }

    if (Date.now() >= deadlineAt) {
      throw new RpcDeadlineExceededError(this.serviceName, pattern, lastError);
    }

    throw new RpcUnavailableError(this.serviceName, pattern, lastError);
  }

  private assertCircuitClosed(pattern: string): void {
    const state = this.circuit.get(pattern);

    if (state === undefined || state.openUntil <= Date.now()) {
      return;
    }

    throw new RpcUnavailableError(this.serviceName, pattern, new Error('Circuit breaker is open'));
  }

  private recordFailure(pattern: string): void {
    const state = this.circuit.get(pattern) ?? { failures: 0, openUntil: 0 };
    const failures = state.failures + 1;

    this.circuit.set(pattern, {
      failures,
      openUntil: failures >= this.failureThreshold ? Date.now() + this.cooldownMs : state.openUntil,
    });
  }
}
