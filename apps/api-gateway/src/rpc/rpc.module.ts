/* eslint-disable eslint/sort-keys */
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, type RmqOptions, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, POSTS_SERVICE, QUEUES, USERS_SERVICE } from '@social-network/contracts';
import type { Env } from '../config/env';

function rmqOptions(config: ConfigService<Env, true>, queue: string): RmqOptions {
  return {
    options: {
      queue,
      queueOptions: { durable: true },
      urls: [config.get('RABBITMQ_URL', { infer: true })],
    },
    transport: Transport.RMQ,
  };
}

@Module({
  imports: [
    ClientsModule.registerAsync({
      isGlobal: true,
      clients: [
        {
          imports: [ConfigModule],
          inject: [ConfigService],
          name: AUTH_SERVICE,
          useFactory: (config: ConfigService<Env, true>) => rmqOptions(config, QUEUES.auth),
        },
        {
          imports: [ConfigModule],
          inject: [ConfigService],
          name: USERS_SERVICE,
          useFactory: (config: ConfigService<Env, true>) => rmqOptions(config, QUEUES.users),
        },
        {
          imports: [ConfigModule],
          inject: [ConfigService],
          name: POSTS_SERVICE,
          useFactory: (config: ConfigService<Env, true>) => rmqOptions(config, QUEUES.posts),
        },
      ],
    }),
  ],
})
export class RpcModule {}
