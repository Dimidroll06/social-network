import { z } from 'zod';

const DEFAULT_AUDIENCE = 'social-network-api';
const DEFAULT_AUTH_RATE_LIMIT_LIMIT = 10;
const DEFAULT_AUTH_RATE_LIMIT_TTL_MS = 60_000;
const DEFAULT_CORS_ORIGINS = 'http://localhost:8080,http://localhost:5173';
const DEFAULT_ISSUER = 'social-network';
const DEFAULT_KEY_ID = 'dev';
const DEFAULT_PORT = 3001;
const DEFAULT_RATE_LIMIT_LIMIT = 100;
const DEFAULT_RATE_LIMIT_TTL_MS = 60_000;
const DEFAULT_REDIS_URL = 'redis://localhost:6379';
const MAX_PORT = 65_535;
const MIN_ORIGIN_LENGTH = 1;
const MIN_PORT = 1;
const MIN_STRING_LENGTH = 1;

export const DEFAULT_AUTH_RATE_LIMIT = {
  limit: DEFAULT_AUTH_RATE_LIMIT_LIMIT,
  ttl: DEFAULT_AUTH_RATE_LIMIT_TTL_MS,
} as const;

export const envSchema = z.object({
  AUTH_RATE_LIMIT_LIMIT: z.coerce.number().int().positive().default(DEFAULT_AUTH_RATE_LIMIT_LIMIT),
  AUTH_RATE_LIMIT_TTL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(DEFAULT_AUTH_RATE_LIMIT_TTL_MS),
  CORS_ORIGINS: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_CORS_ORIGINS),
  JWT_AUDIENCE: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_AUDIENCE),
  JWT_ISSUER: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_ISSUER),
  JWT_KEY_ID: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_KEY_ID),
  JWT_PUBLIC_KEY_BASE64: z.string().min(MIN_STRING_LENGTH),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(MIN_PORT).max(MAX_PORT).default(DEFAULT_PORT),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/u }).default('amqp://guest:guest@localhost:5672'),
  RATE_LIMIT_LIMIT: z.coerce.number().int().positive().default(DEFAULT_RATE_LIMIT_LIMIT),
  RATE_LIMIT_TTL_MS: z.coerce.number().int().positive().default(DEFAULT_RATE_LIMIT_TTL_MS),
  REDIS_URL: z.url({ protocol: /^redis(?:s)?$/u }).default(DEFAULT_REDIS_URL),
});

export type Env = z.infer<typeof envSchema>;

export function parseCorsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length >= MIN_ORIGIN_LENGTH);
}
