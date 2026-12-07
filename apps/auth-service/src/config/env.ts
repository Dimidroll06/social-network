import { z } from 'zod';

const DEFAULT_ACCESS_TTL_SECONDS = 900;
const DEFAULT_AUDIENCE = 'social-network-api';
const DEFAULT_ISSUER = 'social-network';
const DEFAULT_KEY_ID = 'dev';
const DEFAULT_PORT = 3004;
const DEFAULT_REDIS_URL = 'redis://localhost:6379';
const DEFAULT_REFRESH_TTL_SECONDS = 604_800;
const MAX_PORT = 65_535;
const MIN_PORT = 1;
const MIN_STRING_LENGTH = 1;

export const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/u }),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(DEFAULT_ACCESS_TTL_SECONDS),
  JWT_AUDIENCE: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_AUDIENCE),
  JWT_ISSUER: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_ISSUER),
  JWT_KEY_ID: z.string().min(MIN_STRING_LENGTH).default(DEFAULT_KEY_ID),
  JWT_PRIVATE_KEY_BASE64: z.string().min(MIN_STRING_LENGTH),
  JWT_PUBLIC_KEY_BASE64: z.string().min(MIN_STRING_LENGTH),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(DEFAULT_REFRESH_TTL_SECONDS),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(MIN_PORT).max(MAX_PORT).default(DEFAULT_PORT),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/u }).default('amqp://guest:guest@localhost:5672'),
  REDIS_URL: z.url({ protocol: /^redis(?:s)?$/u }).default(DEFAULT_REDIS_URL),
});

export type Env = z.infer<typeof envSchema>;
