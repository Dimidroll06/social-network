import { z } from 'zod';

const DEFAULT_PORT = 3003;
const DEFAULT_REDIS_URL = 'redis://localhost:6379';
const MAX_PORT = 65_535;
const MIN_PORT = 1;
const DEFAULT_OUTBOX_BATCH_SIZE = 50;
const DEFAULT_OUTBOX_MAX_ATTEMPTS = 10;
const DEFAULT_OUTBOX_POLL_INTERVAL_MS = 1000;
const MIN_OUTBOX_VALUE = 1;

export const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/u }),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  OUTBOX_BATCH_SIZE: z.coerce
    .number()
    .int()
    .min(MIN_OUTBOX_VALUE)
    .default(DEFAULT_OUTBOX_BATCH_SIZE),
  OUTBOX_MAX_ATTEMPTS: z.coerce
    .number()
    .int()
    .min(MIN_OUTBOX_VALUE)
    .default(DEFAULT_OUTBOX_MAX_ATTEMPTS),
  OUTBOX_POLL_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(MIN_OUTBOX_VALUE)
    .default(DEFAULT_OUTBOX_POLL_INTERVAL_MS),
  PORT: z.coerce.number().int().min(MIN_PORT).max(MAX_PORT).default(DEFAULT_PORT),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/u }).default('amqp://guest:guest@localhost:5672'),
  REDIS_URL: z.url({ protocol: /^redis(?:s)?$/u }).default(DEFAULT_REDIS_URL),
});

export type Env = z.infer<typeof envSchema>;
