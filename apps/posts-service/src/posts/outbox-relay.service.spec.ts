/* eslint-disable eslint/no-magic-numbers, typescript/no-unsafe-assignment, unicorn/no-null */
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { ClientProxy } from '@nestjs/microservices';
import { POST_EVENT_TYPES, type PostLikeEvent } from '@social-network/contracts';
import { of, throwError } from 'rxjs';
import type { Env } from '../config/env';
import type { OutboxEvent } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { OutboxRelayService } from './outbox-relay.service';

const eventId = '019a8f5c-0000-7000-8000-000000000020';
const postId = '019a8f5c-0000-7000-8000-000000000010';
const userId = '019a8f5c-0000-7000-8000-000000000001';
const occurredAt = new Date('2026-12-12T00:00:00.000Z');

const payload: PostLikeEvent = {
  eventId,
  occurredAt: occurredAt.toISOString(),
  postId,
  type: POST_EVENT_TYPES.Liked,
  userId,
  version: 1,
};

function outboxEvent(attempts = 0): OutboxEvent {
  return {
    aggregateId: postId,
    attempts,
    createdAt: occurredAt,
    eventType: POST_EVENT_TYPES.Liked,
    id: eventId,
    lastError: null,
    occurredAt,
    payload,
    publishedAt: null,
  };
}

function createHarness(): {
  emit: jest.Mock;
  findMany: jest.Mock;
  relay: OutboxRelayService;
  update: jest.Mock;
} {
  const findMany = jest.fn().mockResolvedValue([]);
  const update = jest.fn().mockResolvedValue({});
  const prisma = {
    outboxEvent: { findMany, update },
  } as unknown as PrismaService;
  const emit = jest.fn().mockReturnValue(of(true));
  const client = { emit } as unknown as ClientProxy;
  const values = {
    OUTBOX_BATCH_SIZE: 50,
    OUTBOX_MAX_ATTEMPTS: 3,
    OUTBOX_POLL_INTERVAL_MS: 1000,
  };
  const config = {
    get: jest.fn((key: keyof typeof values) => values[key]),
  } as unknown as ConfigService<Env, true>;

  return { emit, findMany, relay: new OutboxRelayService(prisma, client, config), update };
}

describe('OutboxRelayService', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    // eslint-disable-next-line jest/prefer-mock-return-shorthand, unicorn/no-useless-undefined
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('publishes pending events and marks them as published', async () => {
    expect.hasAssertions();

    const { emit, findMany, relay, update } = createHarness();
    findMany.mockResolvedValue([outboxEvent()]);

    await relay.drain();

    expect(findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'asc' },
      take: 50,
      where: { publishedAt: null },
    });
    expect(emit).toHaveBeenCalledWith(POST_EVENT_TYPES.Liked, payload);
    expect(update).toHaveBeenCalledWith({
      data: { publishedAt: expect.any(Date) },
      where: { id: eventId },
    });
  });

  it('records an attempt and the error when publishing fails', async () => {
    expect.hasAssertions();

    const { emit, findMany, relay, update } = createHarness();
    findMany.mockResolvedValue([outboxEvent()]);
    emit.mockReturnValue(throwError(() => new Error('rabbit is down')));

    await relay.drain();

    expect(update).toHaveBeenCalledWith({
      data: { attempts: 1, lastError: 'rabbit is down' },
      where: { id: eventId },
    });
    expect(warnSpy).toHaveBeenCalledWith(
      `Outbox event ${eventId} failed on attempt 1: rabbit is down`,
    );
  });

  it('stops retrying after the maximum number of attempts', async () => {
    expect.hasAssertions();

    const { emit, findMany, relay, update } = createHarness();
    findMany.mockResolvedValue([outboxEvent(2)]);
    emit.mockReturnValue(throwError(() => new Error('rabbit is down')));

    await relay.drain();

    expect(update).toHaveBeenCalledWith({
      data: {
        attempts: 3,
        lastError: 'rabbit is down',
        publishedAt: expect.any(Date),
      },
      where: { id: eventId },
    });
    expect(warnSpy).toHaveBeenCalledWith(
      `Outbox event ${eventId} failed on attempt 3: rabbit is down`,
    );
  });

  it('does nothing when there are no pending events', async () => {
    expect.hasAssertions();

    const { emit, relay, update } = createHarness();

    await relay.drain();

    expect(emit).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('polls on an interval until the module is destroyed', () => {
    expect.hasAssertions();
    jest.useFakeTimers();

    const { relay } = createHarness();
    // eslint-disable-next-line unicorn/no-useless-undefined
    const drain = jest.spyOn(relay, 'drain').mockResolvedValue(undefined);

    relay.onModuleInit();
    jest.advanceTimersByTime(1000);
    expect(drain).toHaveBeenCalledTimes(1);

    relay.onModuleDestroy();
    jest.advanceTimersByTime(1000);
    jest.useRealTimers();
    expect(drain).toHaveBeenCalledTimes(1);
  });
});
