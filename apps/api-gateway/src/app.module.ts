import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { POSTS_SERVICE, QUEUES, USERS_SERVICE } from '@social-network/contracts';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthController } from './health.controller';

const RABBITMQ_URL = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';

@Module({
  controllers: [AppController, HealthController],
  imports: [
    ClientsModule.register([
      {
        name: USERS_SERVICE,
        options: {
          queue: QUEUES.users,
          queueOptions: { durable: true },
          urls: [RABBITMQ_URL],
        },
        transport: Transport.RMQ,
      },
      {
        name: POSTS_SERVICE,
        options: {
          queue: QUEUES.posts,
          queueOptions: { durable: true },
          urls: [RABBITMQ_URL],
        },
        transport: Transport.RMQ,
      },
    ]),
  ],
  providers: [AppService],
})
export class AppModule {}
