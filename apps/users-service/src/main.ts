import { NestFactory } from '@nestjs/core';
import { type MicroserviceOptions, Transport } from '@nestjs/microservices';
import { QUEUES } from '@social-network/contracts';
import { AppModule } from './app.module';

const RABBITMQ_URL = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';
const PREFETCH_COUNT = 10;

async function bootstrap(): Promise<void> {
  const microserviceOptions: MicroserviceOptions = {
    options: {
      noAck: false,
      prefetchCount: PREFETCH_COUNT,
      queue: QUEUES.users,
      queueOptions: { durable: true },
      urls: [RABBITMQ_URL],
    },
    transport: Transport.RMQ,
  };

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    microserviceOptions,
  );

  app.enableShutdownHooks();
  await app.listen();
}

void bootstrap();
