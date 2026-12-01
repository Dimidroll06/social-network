import { NestFactory } from '@nestjs/core';
import { type MicroserviceOptions, Transport } from '@nestjs/microservices';
import { QUEUES } from '@social-network/contracts';
import { AppModule } from './app.module';

const RABBITMQ_URL = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';
const DEFAULT_PORT = 3001;
const PREFETCH_COUNT = 10;

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  const microserviceOptions: MicroserviceOptions = {
    options: {
      noAck: false,
      prefetchCount: PREFETCH_COUNT,
      queue: QUEUES.gateway,
      queueOptions: { durable: true },
      urls: [RABBITMQ_URL],
    },
    transport: Transport.RMQ,
  };

  // HTTP stays for the frontend; RabbitMQ is used to talk to microservices.
  app.connectMicroservice<MicroserviceOptions>(microserviceOptions);

  app.enableShutdownHooks();
  await app.startAllMicroservices();
  await app.listen(process.env.PORT ?? DEFAULT_PORT);
}

void bootstrap();
