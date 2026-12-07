import {
  QUEUES,
  SERVICE_NAMES,
  serviceNameSchema,
  servicePingRequestSchema,
  servicePingResponseSchema,
  serviceReadinessResponseSchema,
} from './common.js';

const timestamp = new Date().toISOString();

describe('QUEUES', () => {
  it('keeps the queue names stable', () => {
    expect.hasAssertions();
    expect(QUEUES).toStrictEqual({
      auth: 'auth-service',
      gateway: 'api-gateway',
      posts: 'posts-service',
      users: 'users-service',
    });
  });

  it('lists every queue once', () => {
    expect.hasAssertions();
    expect(new Set(SERVICE_NAMES).size).toBe(SERVICE_NAMES.length);
  });
});

describe('serviceNameSchema', () => {
  it('accepts known queues', () => {
    expect.hasAssertions();
    expect(SERVICE_NAMES.map((name) => serviceNameSchema.parse(name))).toStrictEqual([
      ...SERVICE_NAMES,
    ]);
  });

  it('rejects unknown queues', () => {
    expect.hasAssertions();
    expect(serviceNameSchema.safeParse('unknown-service').success).toBe(false);
  });
});

describe('servicePingRequestSchema', () => {
  it('accepts an empty request', () => {
    expect.hasAssertions();
    expect(servicePingRequestSchema.parse({})).toStrictEqual({});
  });

  it('rejects extra fields', () => {
    expect.hasAssertions();
    expect(servicePingRequestSchema.safeParse({ extra: true }).success).toBe(false);
  });
});

describe('servicePingResponseSchema', () => {
  it('accepts a valid response', () => {
    expect.hasAssertions();

    const response = {
      service: QUEUES.users,
      status: 'ok',
      timestamp,
    };

    expect(servicePingResponseSchema.parse(response)).toStrictEqual(response);
  });

  it('rejects an unknown service', () => {
    expect.hasAssertions();

    expect(
      servicePingResponseSchema.safeParse({
        service: 'unknown-service',
        status: 'ok',
        timestamp,
      }).success,
    ).toBe(false);
  });

  it('rejects an invalid timestamp', () => {
    expect.hasAssertions();

    expect(
      servicePingResponseSchema.safeParse({
        service: QUEUES.users,
        status: 'ok',
        timestamp: 'yesterday',
      }).success,
    ).toBe(false);
  });

  it('rejects extra fields', () => {
    expect.hasAssertions();

    expect(
      servicePingResponseSchema.safeParse({
        extra: true,
        service: QUEUES.users,
        status: 'ok',
        timestamp,
      }).success,
    ).toBe(false);
  });
});

describe('serviceReadinessResponseSchema', () => {
  it('accepts a healthy response', () => {
    expect.hasAssertions();

    const response = {
      database: 'ok',
      service: QUEUES.posts,
      status: 'ok',
      timestamp,
    };

    expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
  });

  it('accepts a failed response', () => {
    expect.hasAssertions();

    const response = {
      database: 'error',
      service: QUEUES.posts,
      status: 'error',
      timestamp,
    };

    expect(serviceReadinessResponseSchema.parse(response)).toStrictEqual(response);
  });

  it('rejects an invalid database status', () => {
    expect.hasAssertions();

    expect(
      serviceReadinessResponseSchema.safeParse({
        database: 'unknown',
        service: QUEUES.posts,
        status: 'ok',
        timestamp,
      }).success,
    ).toBe(false);
  });
});
