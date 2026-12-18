import { envSchema } from './env';

describe('envSchema', () => {
  it('requires a database URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({}).success).toBe(false);
  });

  it('applies defaults', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({ DATABASE_URL: 'postgresql://user:pass@localhost:5432/posts' }),
    ).toStrictEqual({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/posts',
      LOG_LEVEL: 'info',
      NODE_ENV: 'development',
      OUTBOX_BATCH_SIZE: 50,
      OUTBOX_MAX_ATTEMPTS: 10,
      OUTBOX_POLL_INTERVAL_MS: 1000,
      PORT: 3003,
      RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
      REDIS_URL: 'redis://localhost:6379',
    });
  });

  it('accepts a valid environment', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({
        DATABASE_URL: 'postgres://user:pass@localhost:5432/posts',
        LOG_LEVEL: 'debug',
        NODE_ENV: 'test',
        OUTBOX_BATCH_SIZE: '100',
        OUTBOX_MAX_ATTEMPTS: '5',
        OUTBOX_POLL_INTERVAL_MS: '250',
        PORT: '4000',
        RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
        REDIS_URL: 'redis://localhost:6380',
      }),
    ).toStrictEqual({
      DATABASE_URL: 'postgres://user:pass@localhost:5432/posts',
      LOG_LEVEL: 'debug',
      NODE_ENV: 'test',
      OUTBOX_BATCH_SIZE: 100,
      OUTBOX_MAX_ATTEMPTS: 5,
      OUTBOX_POLL_INTERVAL_MS: 250,
      PORT: 4000,
      RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
      REDIS_URL: 'redis://localhost:6380',
    });
  });

  it('rejects a non-postgres database URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ DATABASE_URL: 'mysql://localhost/posts' }).success).toBe(false);
  });

  it('rejects an invalid port', () => {
    expect.hasAssertions();
    expect(
      envSchema.safeParse({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/posts',
        PORT: '70000',
      }).success,
    ).toBe(false);
  });

  it('rejects a non-positive outbox batch size', () => {
    expect.hasAssertions();
    expect(
      envSchema.safeParse({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/posts',
        OUTBOX_BATCH_SIZE: '0',
      }).success,
    ).toBe(false);
  });
});
