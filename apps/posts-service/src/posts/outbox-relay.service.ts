/* eslint-disable eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/no-ternary, unicorn/no-null */
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ClientProxy } from '@nestjs/microservices';
import { POSTS_SERVICE } from '@social-network/contracts';
import { firstValueFrom, timeout } from 'rxjs';
import type { Env } from '../config/env';
import type { OutboxEvent } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const PUBLISH_TIMEOUT_MS = 5000;

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

@Injectable()
export class OutboxRelayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelayService.name);

  private running = false;

  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(POSTS_SERVICE) private readonly client: ClientProxy,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit(): void {
    const interval = this.config.get('OUTBOX_POLL_INTERVAL_MS', { infer: true });

    this.timer = setInterval(() => {
      void this.drain();
    }, interval);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async drain(): Promise<void> {
    if (this.running) {
      return;
    }

    this.running = true;

    try {
      await this.publishBatch();
    } catch (error) {
      this.logger.error(`Outbox polling failed: ${toErrorMessage(error)}`);
    } finally {
      this.running = false;
    }
  }

  private async publishBatch(): Promise<void> {
    const events = await this.prisma.outboxEvent.findMany({
      orderBy: { createdAt: 'asc' },
      take: this.config.get('OUTBOX_BATCH_SIZE', { infer: true }),
      where: { publishedAt: null },
    });

    for (const event of events) {
      await this.publish(event);
    }
  }

  private async publish(event: OutboxEvent): Promise<void> {
    try {
      await firstValueFrom(
        this.client.emit(event.eventType, event.payload).pipe(timeout(PUBLISH_TIMEOUT_MS)),
      );
      await this.prisma.outboxEvent.update({
        data: { publishedAt: new Date() },
        where: { id: event.id },
      });
    } catch (error) {
      await this.recordFailure(event, toErrorMessage(error));
    }
  }

  private async recordFailure(event: OutboxEvent, message: string): Promise<void> {
    const attempts = event.attempts + 1;
    const exhausted = attempts >= this.config.get('OUTBOX_MAX_ATTEMPTS', { infer: true });

    await this.prisma.outboxEvent.update({
      data: {
        attempts,
        lastError: message,
        ...(exhausted ? { publishedAt: new Date() } : {}),
      },
      where: { id: event.id },
    });

    this.logger.warn(`Outbox event ${event.id} failed on attempt ${String(attempts)}: ${message}`);
  }
}
