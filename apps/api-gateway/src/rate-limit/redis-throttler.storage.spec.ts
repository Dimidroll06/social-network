/* eslint-disable eslint/no-magic-numbers */
import type { Redis } from 'ioredis';
import type { RedisService } from '../redis/redis.service';
import { RedisThrottlerStorage } from './redis-throttler.storage';

const TTL_MS = 60_000;
const MISSING_KEY = -2;

interface RedisMockOptions {
  incrResult?: number;
  storedHits?: string;
}

interface RedisMock {
  get: jest.Mock;
  incr: jest.Mock;
  pexpire: jest.Mock;
  pttl: jest.Mock;
  set: jest.Mock;
}

function createStorage(options: RedisMockOptions = {}): {
  client: RedisMock;
  storage: RedisThrottlerStorage;
} {
  const client: RedisMock = {
    get: jest.fn(() => Promise.resolve(options.storedHits)),
    incr: jest.fn(() => Promise.resolve(options.incrResult ?? 1)),
    pexpire: jest.fn(() => Promise.resolve(1)),
    pttl: jest.fn(() => Promise.resolve(TTL_MS)),
    set: jest.fn(() => Promise.resolve('OK')),
  };

  return {
    client,
    storage: new RedisThrottlerStorage({ client: client as unknown as Redis } as RedisService),
  };
}

describe('RedisThrottlerStorage', () => {
  it('counts a hit and applies a TTL to a new bucket', async () => {
    expect.hasAssertions();

    const { client, storage } = createStorage();
    client.pttl.mockResolvedValueOnce(MISSING_KEY).mockResolvedValueOnce(TTL_MS);

    const record = await storage.increment('abc', TTL_MS, 100, TTL_MS, 'default');

    expect(client.incr).toHaveBeenCalledWith('rate-limit:default:abc');
    expect(client.pexpire).toHaveBeenCalledWith('rate-limit:default:abc', TTL_MS);
    expect(record).toStrictEqual({
      isBlocked: false,
      timeToBlockExpire: 0,
      timeToExpire: 60,
      totalHits: 1,
    });
  });

  it('blocks and stores the block duration once the limit is exceeded', async () => {
    expect.hasAssertions();

    const { client, storage } = createStorage({ incrResult: 101, storedHits: '101' });
    client.pttl.mockResolvedValueOnce(MISSING_KEY).mockResolvedValueOnce(TTL_MS);

    const record = await storage.increment('abc', TTL_MS, 100, TTL_MS, 'default');

    expect(client.set).toHaveBeenCalledWith('rate-limit:block:default:abc', '101', 'PX', TTL_MS);
    expect(client.pexpire).toHaveBeenCalledWith('rate-limit:default:abc', TTL_MS);
    expect(record.isBlocked).toBe(true);
    expect(record.timeToBlockExpire).toBe(60);
    expect(record.totalHits).toBe(101);
  });

  it('reports the remaining block without incrementing while blocked', async () => {
    expect.hasAssertions();

    const { client, storage } = createStorage({ storedHits: '101' });
    client.pttl.mockResolvedValueOnce(30_000).mockResolvedValueOnce(TTL_MS);

    const record = await storage.increment('abc', TTL_MS, 100, TTL_MS, 'default');

    expect(client.incr).not.toHaveBeenCalled();
    expect(record).toStrictEqual({
      isBlocked: true,
      timeToBlockExpire: 30,
      timeToExpire: 60,
      totalHits: 101,
    });
  });

  it('blocks without a persistent block key when blockDuration is zero', async () => {
    expect.hasAssertions();

    const { client, storage } = createStorage({ incrResult: 11, storedHits: '11' });
    client.pttl.mockResolvedValueOnce(MISSING_KEY).mockResolvedValueOnce(TTL_MS);

    const record = await storage.increment('abc', TTL_MS, 10, 0, 'default');

    expect(client.set).not.toHaveBeenCalled();
    expect(record.isBlocked).toBe(true);
    expect(record.timeToBlockExpire).toBe(60);
  });

  it('sets the TTL again when the bucket has no expiry', async () => {
    expect.hasAssertions();

    const { client, storage } = createStorage();
    client.pttl.mockResolvedValueOnce(MISSING_KEY).mockResolvedValueOnce(-1);

    await storage.increment('abc', TTL_MS, 100, TTL_MS, 'default');

    expect(client.pexpire).toHaveBeenCalledWith('rate-limit:default:abc', TTL_MS);
  });
});
