import { envSchema } from './env';

describe('envSchema', () => {
  it('requires a database URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({}).success).toBe(false);
  });

  it('applies defaults', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({ DATABASE_URL: 'postgresql://user:pass@localhost:5432/users' }),
    ).toStrictEqual({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/users',
      LOG_LEVEL: 'info',
      NODE_ENV: 'development',
      PORT: 3002,
      RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
    });
  });

  it('accepts a valid environment', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({
        DATABASE_URL: 'postgres://user:pass@localhost:5432/users',
        LOG_LEVEL: 'debug',
        NODE_ENV: 'test',
        PORT: '4000',
        RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
      }),
    ).toStrictEqual({
      DATABASE_URL: 'postgres://user:pass@localhost:5432/users',
      LOG_LEVEL: 'debug',
      NODE_ENV: 'test',
      PORT: 4000,
      RABBITMQ_URL: 'amqp://user:pass@rabbitmq:5672',
    });
  });

  it('rejects a non-postgres database URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ DATABASE_URL: 'mysql://localhost/users' }).success).toBe(false);
  });

  it('rejects an invalid port', () => {
    expect.hasAssertions();
    expect(
      envSchema.safeParse({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/users',
        PORT: '70000',
      }).success,
    ).toBe(false);
  });
});
