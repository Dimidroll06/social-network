import { envSchema } from './env';

const baseEnv = {
  JWT_PUBLIC_KEY_BASE64: 'public-key',
};

describe('envSchema', () => {
  it('requires a public key', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({}).success).toBe(false);
  });

  it('applies defaults', () => {
    expect.hasAssertions();

    expect(envSchema.parse(baseEnv)).toStrictEqual({
      ...baseEnv,
      JWT_AUDIENCE: 'social-network-api',
      JWT_ISSUER: 'social-network',
      JWT_KEY_ID: 'dev',
      LOG_LEVEL: 'info',
      NODE_ENV: 'development',
      PORT: 3001,
      RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
      REDIS_URL: 'redis://localhost:6379',
    });
  });

  it('accepts a valid environment', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({
        ...baseEnv,
        JWT_AUDIENCE: 'mobile-app',
        JWT_ISSUER: 'https://auth.example.com',
        JWT_KEY_ID: '2026-12',
        LOG_LEVEL: 'debug',
        NODE_ENV: 'test',
        PORT: '4000',
        RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
        REDIS_URL: 'rediss://redis:6379',
      }),
    ).toStrictEqual({
      ...baseEnv,
      JWT_AUDIENCE: 'mobile-app',
      JWT_ISSUER: 'https://auth.example.com',
      JWT_KEY_ID: '2026-12',
      LOG_LEVEL: 'debug',
      NODE_ENV: 'test',
      PORT: 4000,
      RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
      REDIS_URL: 'rediss://redis:6379',
    });
  });

  it('rejects a non-redis URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ ...baseEnv, REDIS_URL: 'http://redis:6379' }).success).toBe(false);
  });

  it('rejects an invalid port', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ ...baseEnv, PORT: '70000' }).success).toBe(false);
  });
});
