import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type MicroserviceOptions, Transport } from '@nestjs/microservices';
import { QUEUES } from '@social-network/contracts';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import type { Env } from './config/env';

const PREFETCH_COUNT = 10;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  await app.init();

  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const microserviceOptions: MicroserviceOptions = {
    options: {
      noAck: false,
      prefetchCount: PREFETCH_COUNT,
      queue: QUEUES.users,
      queueOptions: { durable: true },
      urls: [config.get('RABBITMQ_URL', { infer: true })],
    },
    transport: Transport.RMQ,
  };

  app.connectMicroservice<MicroserviceOptions>(microserviceOptions, { inheritAppConfig: true });

  app.enableShutdownHooks();
  await app.startAllMicroservices();
  await app.listen(config.get('PORT', { infer: true }));
}

void bootstrap();
