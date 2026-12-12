/* eslint-disable eslint/init-declarations, eslint/max-classes-per-file, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-ternary, import/exports-last, promise/avoid-new */
import type { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_RETRY_ATTEMPTS = 1;
const DEFAULT_RETRY_DELAY_MS = 150;
const DEFAULT_FAILURE_THRESHOLD = 5;
const DEFAULT_COOLDOWN_MS = 15_000;

export interface ResilientRpcOptions {
  cooldownMs?: number;
  failureThreshold?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
  serviceName: string;
  timeoutMs?: number;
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

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export class ResilientRpcClient {
  private readonly circuit = new Map<string, CircuitState>();

  private readonly cooldownMs: number;

  private readonly failureThreshold: number;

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
    this.failureThreshold = options.failureThreshold ?? DEFAULT_FAILURE_THRESHOLD;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  }

  async send<TResult>(pattern: string, input: unknown): Promise<TResult> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.retryAttempts; attempt += 1) {
      this.assertCircuitClosed(pattern);

      try {
        const result = await firstValueFrom(
          this.client.send<TResult>(pattern, input).pipe(timeout(this.timeoutMs)),
        );

        this.circuit.delete(pattern);

        return result;
      } catch (error) {
        lastError = error;
        this.recordFailure(pattern);
      }

      if (attempt < this.retryAttempts) {
        await delay(this.retryDelayMs);
      }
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
