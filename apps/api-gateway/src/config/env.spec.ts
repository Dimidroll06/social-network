import { envSchema } from './env';

describe('envSchema', () => {
  it('applies defaults', () => {
    expect.hasAssertions();

    expect(envSchema.parse({})).toStrictEqual({
      LOG_LEVEL: 'info',
      NODE_ENV: 'development',
      PORT: 3001,
      RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
    });
  });

  it('accepts a valid environment', () => {
    expect.hasAssertions();

    expect(
      envSchema.parse({
        LOG_LEVEL: 'debug',
        NODE_ENV: 'test',
        PORT: '4000',
        RABBITMQ_URL: 'amqps://user:pass@rabbitmq:5671',
      }),
    ).toStrictEqual({
      LOG_LEVEL: 'debug',
      NODE_ENV: 'test',
      PORT: 4000,
      RABBITMQ_URL: 'amqps://user:pass@rabbitmq:5671',
    });
  });

  it('rejects a non-amqp URL', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ RABBITMQ_URL: 'http://rabbitmq:15672' }).success).toBe(false);
  });

  it('rejects an invalid port', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ PORT: '0' }).success).toBe(false);
    expect(envSchema.safeParse({ PORT: '70000' }).success).toBe(false);
  });

  it('rejects an unknown log level', () => {
    expect.hasAssertions();
    expect(envSchema.safeParse({ LOG_LEVEL: 'verbose' }).success).toBe(false);
  });
});
