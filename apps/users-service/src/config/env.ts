import { z } from 'zod';

export const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/u }),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  RABBITMQ_URL: z.url({ protocol: /^amqps?$/u }).default('amqp://guest:guest@localhost:5672'),
});

export type Env = z.infer<typeof envSchema>;
