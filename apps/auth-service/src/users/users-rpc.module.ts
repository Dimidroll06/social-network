import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QUEUES, USERS_SERVICE } from '@social-network/contracts';
import type { Env } from '../config/env';
import { UsersRpcClient } from './users-rpc.client';

@Module({
  exports: [UsersRpcClient],
  imports: [
    ClientsModule.registerAsync([
      {
        imports: [ConfigModule],
        inject: [ConfigService],
        name: USERS_SERVICE,
        useFactory: (config: ConfigService<Env, true>) => ({
          options: {
            queue: QUEUES.users,
            queueOptions: { durable: true },
            urls: [config.get('RABBITMQ_URL', { infer: true })],
          },
          transport: Transport.RMQ,
        }),
      },
    ]),
  ],
  providers: [UsersRpcClient],
})
export class UsersRpcModule {}
