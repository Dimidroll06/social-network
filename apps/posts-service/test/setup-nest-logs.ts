import { Logger } from '@nestjs/common';

const BLOCKED_METHODS = ['error', 'fatal', 'warn'] as const;

const loggerPrototype = Logger.prototype as unknown as Record<string, (...args: unknown[]) => void>;

function stringify(value: unknown): string {
  if (value instanceof Error) {
    return value.message;
  }

  return String(value);
}

for (const method of BLOCKED_METHODS) {
  loggerPrototype[method] = function blockedLog(...args: unknown[]): never {
    const message = args.map((value) => stringify(value)).join(' ');

    throw new Error(`Unexpected Nest ${method} log during tests: ${message}`);
  };
}
