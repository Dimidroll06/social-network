import { envSchema } from './env';

const baseEnv = {
  DATABASE_URL: 'postgresql://auth:pass@localhost:5435/auth',
  JWT_PRIVATE_KEY_BASE64: 'private-key',
  JWT_PUBLIC_KEY_BASE64: 'public-key',
};

describe('envSchema', () => {
  it('requires a database URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({}).success).toBe(false);
  });

  it('requires JWT keys', () => {
    expect.hasAssertions();
    expect(
      envSchema.safeParse({ DATABASE_URL: 'postgresql://auth:pass@localhost:5435/auth' }).success,
    ).toBe(false);
  });

  it('applies defaults', () => {
    expect.hasAssertions();

    expect(envSchema.parse(baseEnv)).toStrictEqual({
      ...baseEnv,
      JWT_ACCESS_TTL_SECONDS: 900,
      JWT_AUDIENCE: 'social-network-api',
      JWT_ISSUER: 'social-network',
      JWT_KEY_ID: 'dev',
      JWT_REFRESH_TTL_SECONDS: 604_800,
      LOG_LEVEL: 'info',
      NODE_ENV: 'development',
      PORT: 3004,
      RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
      REDIS_URL: 'redis://localhost:6379',
    });
  });

  it('rejects a non-postgres database URL', () => {
    expect.hasAssertions();
    expect(
      envSchema.safeParse({ ...baseEnv, DATABASE_URL: 'mysql://localhost/auth' }).success,
    ).toBe(false);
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
